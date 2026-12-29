// From game/machines.js (docs/visual-comm/plan-b.md, packet A5): the first island, which is linked, builds this one.
// The old file goes in A9.
// What stands at a spot that has a `prop`: the machines of the climb, the places of step four and the things of the beach
// (climb.json, scenes.json), the shapes of the old game made of glass (view/kit.js), thick, with cut edges and one level
// of detail more. Tirza and her friends are view/home/tirza.js's, the old stone's block is view/home/props.js's. set() takes
// game.things() and the flags, flash() lights a
// lock once, update() moves what moves; solids are the discs the feet cannot pass. A thing's own metres: +z its front,
// turned to SIZE's `face` (the gate's to its spot), y up from the land as it is drawn (world/net.js shown).
import { GATE } from '../cloud.js';
import { createHoops, ring } from '../light.js';
import { heightAt } from '../../world/land.js';
import { shown } from '../../world/net.js';
import { SHAPES, flatOf, glow, tops, workshop } from './props.js';
import { createTag, hang } from '../names.js';
import { customers, heap, parts, phone, teller } from './tirza.js';

// top: the name stands 1 m above it, or `above` m. r and reach: the solid disc and the height it stands to. hoop: the
// radius of the ring at its foot once you have opened it. face: [x, z] its front looks to. stand: false, nothing to get
// up on. plinth: it lies on the plate that is there. show: how far from the eye it is still drawn. tall: its real top, where it is higher than its name asks. foot: it
// stands on the highest drawn land this far round it (a step under a part of it lifts it, its plate reaching down)
const SIZE = {
  fridge: { top: 3, r: 1.14, reach: 3, above: .4, hoop: 1.75, foot: 1.1 },
  printer: { top: 1.85, r: 1.36, reach: 1.85, hoop: 2, foot: 1.2 },
  bell: { top: 2.5, r: .3, reach: 2.5, hoop: .95 },
  router: { top: 1.9, r: .95, reach: .5, hoop: 1.5, show: 75, foot: .85 },
  vacuum: { top: .28, hoop: 1.15, show: 65 },
  gate: { top: 4.6, reach: 4.6, hoop: 2.1, show: 220, tall: 5.3 }, // two posts, see solidsOf
  stall: { top: 2.7, r: 1.5, reach: 1.2, above: .55, hoop: 2.2, face: [0, 84], stand: false, foot: 1.3 }, // the awning is in the way
  socks: { top: 1.9, r: .6, reach: 1.9, above: .5, hoop: 1.2, face: [0, 40], stand: false, show: 75 },
  little: { top: 1.6, r: .4, reach: 1.6, above: .45, hoop: .9, face: [0, 84], stand: false, show: 75 },
  box: { top: 2, r: 1, reach: 1.47, above: .5, hoop: 1.6, face: [48, 22], stand: false, foot: 1 },
  phone: { top: 4.2, r: 1.2, reach: 3.4, above: .85, hoop: 2.2, face: [22, -84], stand: false, show: 220 },
  heap: { top: 1.3, r: 1.1, reach: .9, above: .7, hoop: 1.7, face: [18, -86], stand: false },
  teller: { top: 1.8, r: .9, reach: 1.3, above: .55, hoop: 1.5, face: [0, -8], stand: false, show: 75 },
  parts: { top: 4, r: 1, reach: 2.9, above: .5, hoop: 1.6, face: [-50, -64], stand: false },
  stone: { top: 1.75, above: .4, face: [0, 84], plinth: true, show: 75 }, // the old stone of the climb
};
const DRIVE = 2.2;                  // the vacuum drives a circle of this radius round its spot
const FLASH = .9;                   // s a lock lights up when you can try it from now on
// a lock's light: coral while it is shut (gold is kept for you and for what is next), its own colour once open
const SHUT = '#FF8266', GREEN = '#5CF2A5', SKY = '#7FD6FF', WARM = '#FFE6BC';
const RED = '#FF0A28', BLINK = 3; // somebody saw you try it: its light is red while it is shut, and blinks for this long, s
const PAPER = '#E4ECFF', DARK = '#081222'; // the sheets and the holes in things
// the ring at your foot, over 1 so that it glows: gold if they let you in, pink if you forced it (linear light)
const glowing = (hex, k) => [1, 3, 5].map(i => k * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const LET_IN = glowing('#FFB84D', 1.5), FORCED = glowing('#FF4F8B', 1.7);

const PI = Math.PI, TAU = PI * 2;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const lerp = (a, b, t) => a + (b - a) * t;
const highest = (x, z, r) => Math.max(shown(x, z), ...Array.from({ length: 8 }, (_, i) => shown(x + Math.cos(i * PI / 4) * r, z + Math.sin(i * PI / 4) * r)));

// the discs the feet cannot pass: a footprint, a bell's post, or the two posts of the gate, 1.5 m either side of its middle
function solidsOf(m) {
  const size = m.size, g = m.floor;
  if (m.prop === 'gate') {
    return [-1.5, 1.5].map(d => ({ id: m.id, x: m.x + d * Math.cos(m.facing), z: m.z - d * Math.sin(m.facing), r: .25, bottom: g - .8, top: g + size.reach }));
  }
  if (!size.r) return [];
  return [{ id: m.id, x: m.x, z: m.z, r: size.r, bottom: g - .8, top: g + size.reach, stand: size.stand ?? true }];
}

// ---------------------------------------------------------------------------------------- three lights of their own
// a square bar of light along a path in the x-y plane; uv.x runs 0 to 1 along it
function rail(B, scene, path, half) {
  const P = [], N = [], U = [], I = [], long = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  const total = long.reduce((a, l) => a + l, 0);
  let s = 0;
  long.forEach((l, i) => {
    const [ax, ay] = path[i], [bx, by] = path[i + 1], nx = -(by - ay) / l, ny = (bx - ax) / l, u0 = s / total, u1 = (s += l) / total;
    const corners = [[nx, ny, 1], [nx, ny, -1], [-nx, -ny, -1], [-nx, -ny, 1]].map(([x, y, z]) => [x * half, y * half, z * half]);
    corners.forEach((c, k) => {
      const d = corners[(k + 1) % 4], o = P.length / 3, n = [(c[0] + d[0]) / 2 / half, (c[1] + d[1]) / 2 / half, (c[2] + d[2]) / 2 / half];
      P.push(ax + c[0], ay + c[1], c[2], bx + c[0], by + c[1], c[2], bx + d[0], by + d[1], d[2], ax + d[0], ay + d[1], d[2]);
      for (let j = 0; j < 4; j++) N.push(...n);
      U.push(u0, 0, u1, 0, u1, 1, u0, 1);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
  });
  const mesh = new B.Mesh('machine:dashes', scene), data = new B.VertexData();
  Object.assign(data, { positions: P, normals: N, uvs: U, indices: I });
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  return mesh;
}
// ---------------------------------------------------------------------------------------------- the machines
// each: (m, w) → { anim(a), sits?, leave?, stands?, set?, here? }. m: the thing as the game says it is (its node m.root)
const BUILD = {
  // a tall fridge of mint glass: two doors and their handles, a little window that breathes once it is open, a lock, a
  // note under two magnets
  fridge(m, w) {
    const b = w.build(), MINT = '#2FD6B0', CHROME = '#D6F4FF';
    b.plate(2.02, 1.8, { colour: '#1F7C8C' });
    b.slab('paint', [1.66, 2.9, 1.34], [0, 1.53, -.05], { round: .2, bevel: .07, colour: MINT });
    for (const [high, y] of [[1.02, 2.43], [1.7, 1.01]]) b.slab('gloss', [1.6, high, .12], [0, y, .67], { round: .15, bevel: .045, colour: MINT });
    for (const [y, long] of [[2.36, .5], [1.34, .92]]) {
      b.capsule('brass', .045, long + .09, [.6, y, .83], { colour: CHROME, tone: .32, glow: .35 });
      for (const s of [-1, 1]) b.box('brass', [.06, .06, .1], [.6, y + s * (long / 2 - .03), .77], { colour: CHROME, tone: .3, glow: .3, bevel: .01 });
    }
    for (const y of [2.78, 1.72, .32]) b.cyl('brass', .08, .18, [-.8, y, .68], { tess: 10, colour: CHROME });
    b.slab('brass', [.68, .52, .05], [-.3, 2.44, .75], { round: .09, bevel: .014, colour: '#C8FFEA' });
    b.box('paint', [.58, .42, .02], [-.3, 2.44, .775], { colour: DARK, lit: false });
    b.lamp('screen', w.geo.box(.5, .34, .012, { bevel: 0 }), [-.3, 2.44, .79]);
    for (const [y, wide] of [[2.52, .3], [2.44, .36], [2.36, .22]]) b.box('paint', [wide, .024, .006], [-.3 - (.36 - wide) / 2, y, .799], { colour: DARK, lit: false });
    b.slab('brass', [.18, .28, .045], [.36, 1.25, .745], { round: .05, bevel: .012, colour: CHROME });
    b.cyl('paint', .065, .02, [.36, 1.29, .77], { rot: [PI / 2, 0, 0], colour: DARK, tess: 14 });
    b.box('paint', [.026, .085, .018], [.36, 1.245, .769], { colour: DARK, lit: false });
    b.slab('paint', [.34, .38, .014], [-.36, .84, .737], { rot: [0, 0, .08], colour: PAPER, tone: .22, glow: .3, round: .02, bevel: .003 });
    for (const [y, wide] of [[.93, .22], [.86, .18], [.79, .2], [.72, .12]]) b.box('paint', [wide, .018, .006], [-.36 - (.22 - wide) / 2, y, .748], { rot: [0, 0, .08], colour: DARK, lit: false });
    b.ball('gloss', .09, [-.38, 1.03, .752], { colour: '#FF6F7A', seg: 8 });
    b.ball('gloss', .075, [0, .58, .742], { colour: '#5AA8FF', seg: 8 });
    for (const y of [.27, .34, .41]) b.box('paint', [.7, .016, .006], [-.2, y, .733], { colour: '#8CFFE0' });
    const body = b.finish({ name: 'machine:fridge', parent: m.root });
    const halo = w.halo(m.root, [-.3, 2.44, .86], 1.2);
    return {
      anim({ t, calm }) {
        const breath = m.stage === 'open' && !calm ? .72 + .28 * Math.sin(t * 1.9) : 1, colour = w.lampColour(m, SKY);
        body.light('screen', colour, (m.stage === 'shut' ? .62 : 1.1) * breath);
        halo.show(colour, (m.stage === 'shut' ? .22 : .4) * breath);
      },
    };
  },

  // a printer on its stand: a paper feed behind, a panel with three keys and a lamp, a slot with a roller and a tray; while
  // it is open a sheet slides out every five seconds
  printer(m, w) {
    const b = w.build(), BODY = '#5668DC', STAND = '#34509E', TRIM = '#BCD0FF';
    b.plate(2.3, 1.95, { z: .12, colour: '#2C3E8C' });
    for (const x of [-.6, .6]) for (const z of [-.48, .48]) b.box('beam', [.14, .92, .14], [x, .5, z], { colour: STAND });
    b.box('beam', [1.34, .07, 1.1], [0, .3, 0], { colour: STAND });
    b.box('beam', [1.46, .07, 1.18], [0, .94, 0], { colour: STAND });
    for (const [wide, x, y, turn] of [[.52, -.3, .42, 0], [.46, .32, .4, .2]]) b.slab('paint', [wide, .16, .64], [x, y, .02], { rot: [0, turn, 0], round: .02, bevel: .012, colour: PAPER, tone: .18, glow: .2 });
    b.slab('gloss', [2.1, .78, 1.42], [0, 1.37, 0], { round: .12, bevel: .07, colour: BODY });
    b.slab('paint', [1.86, .09, 1.06], [0, 1.8, -.1], { round: .04, bevel: .02, colour: '#7482F0' });
    b.box('paint', [1.9, .014, .006], [0, 1.57, .714], { colour: TRIM });
    b.box('paint', [1.52, .13, .03], [0, 1.16, .716], { colour: DARK, lit: false });
    b.box('brass', [1.6, .035, .09], [0, 1.075, .73], { colour: TRIM });
    b.box('plank', [1.6, .045, .74], [0, 1, 1.07], { rot: [.06, 0, 0], colour: STAND });
    for (const x of [-.8, .8]) b.box('brass', [.05, .1, .7], [x, 1.045, 1.07], { rot: [.06, 0, 0], colour: TRIM });
    for (const x of [-1.056, 1.056]) for (let k = 0; k < 4; k++) b.box('brass', [.012, .028, .56], [x, 1.2 + k * .1, -.1], { colour: TRIM, bevel: 0 });
    b.push([0, 2.1, -.5], [-.34, 0, 0]); // the paper that feeds it
    b.box('paint', [1.2, .62, .02], [0, 0, 0], { colour: PAPER, tone: .3, glow: .45 });
    for (const [y, wide] of [[.19, .86], [.09, .7], [-.01, .8]]) b.box('paint', [wide, .028, .004], [-(.86 - wide) / 2, y, .012], { colour: DARK, lit: false });
    b.pop();
    b.box('beam', [1.34, .52, .05], [0, 2.02, -.58], { rot: [-.34, 0, 0], colour: STAND });
    b.box('paint', [.52, .04, .28], [.62, 1.865, .24], { colour: DARK });
    ['#5CF2A5', SHUT, SKY].forEach((c, i) => b.cyl('gloss', .08, .04, [.48 + i * .14, 1.9, .24], { colour: c, tess: 10 }));
    b.cyl('brass', .22, .08, [-.8, 1.87, .24], { top: .16, colour: TRIM });
    b.lamp('lamp', w.geo.ball(.18, .18, .18, 10), [-.8, 1.96, .24]);
    const body = b.finish({ name: 'machine:printer', parent: m.root });
    const r = w.build(); // the roller in the slot, which turns as the sheet goes
    r.cyl('iron', .12, 1.44, [0, 0, 0], { rot: [0, 0, PI / 2], tess: 12, colour: '#8496F0' });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; r.box('brass', [1.42, .014, .014], [0, Math.cos(a) * .062, Math.sin(a) * .062], { rot: [a, 0, 0], colour: TRIM, bevel: 0 }); }
    const roller = r.finish({ name: 'machine:roller', parent: m.root, at: [0, 1.165, .69], cast: false });
    const s = w.build(); // the sheet: it comes out of the slot, lies on the tray, and goes back
    s.box('paint', [1.2, .012, .66], [0, 0, 0], { colour: PAPER, tone: .22, glow: .35 });
    for (const [z, wide] of [[-.16, .86], [-.04, .7], [.08, .8], [.2, .46]]) s.box('paint', [wide, .006, .03], [-(.86 - wide) / 2, .009, z], { colour: DARK, lit: false });
    const sheet = s.finish({ name: 'machine:sheet', parent: m.root, at: [0, 1.085, .3], cast: false });
    sheet.node.rotation.x = .07;
    const halo = w.halo(m.root, [-.8, 1.96, .3], .9);
    let turn = 0;
    return {
      anim({ t, dt, calm }) {
        const p = ((t % 5) + 5) % 5, open = m.stage === 'open' && !calm;
        const out = open ? sm(0, .8, p) * (1 - sm(1.6, 2.4, p)) : 0; // out .8 s, held .8 s, back .8 s
        sheet.node.position.z = .3 + .72 * out;
        sheet.node.position.y = 1.085 - .045 * out;
        if (open && p < 2.4) turn += dt * (p < .8 ? 6 : p > 1.6 ? -6 : 0);
        roller.node.rotation.x = turn;
        const colour = w.lampColour(m);
        body.light('lamp', colour, 1.2);
        halo.show(colour, m.stage === 'done' ? .15 : .42);
      },
    };
  },

  // a post with a head that turns to you: its lens looks at you whether it is open or not. A little bell hangs beside it
  bell(m, w) {
    const b = w.build(), STEEL = '#3C7FB0', HEAD = '#34AEE0', TRIM = '#CDEFFF';
    b.cyl('stone', .62, .22, [0, .08, 0], { top: .48, tess: 8, colour: '#3D5C9A' });
    b.cyl('beam', .16, 1.56, [0, .97, 0], { tess: 12, colour: STEEL });
    for (const y of [.24, 1.46]) b.torus('brass', .2, .045, [0, y, 0], { tess: 18, colour: TRIM });
    b.box('iron', [.36, .045, .045], [.26, 1.47, 0], { colour: TRIM });
    b.box('iron', [.04, .3, .04], [.18, 1.36, 0], { rot: [0, 0, -.8], colour: TRIM });
    b.finish({ name: 'machine:bell', parent: m.root });
    const h = w.build();
    h.slab('plank', [.54, .74, .26], [0, .38, 0], { round: .13, bevel: .05, colour: HEAD });
    h.slab('brass', [.58, .06, .4], [0, .79, .05], { round: .025, bevel: .015, colour: TRIM }); // its visor
    h.torus('brass', .3, .055, [0, .49, .14], { rot: [PI / 2, 0, 0], tess: 24, colour: TRIM });
    h.lamp('lens', w.geo.ball(.2, .2, .14, 12), [0, .49, .14]);
    h.cyl('brass', .16, .05, [0, .2, .14], { rot: [PI / 2, 0, 0], tess: 18, colour: TRIM });
    h.cyl('paint', .09, .03, [0, .2, .17], { rot: [PI / 2, 0, 0], colour: PAPER, tone: .3, glow: .5, tess: 14 });
    for (const y of [.055, .095]) h.box('iron', [.22, .018, .014], [0, y, .135], { colour: TRIM, bevel: 0 });
    h.cyl('iron', .03, .16, [.18, .88, 0], { colour: TRIM, tess: 6 });
    h.ball('brass', .07, [.18, .98, 0], { colour: '#FFFFFF', seg: 6 });
    const head = h.finish({ name: 'machine:head', parent: m.root, at: [0, 1.7, 0], cast: false });
    const bl = w.build();
    bl.cyl('brass', .24, .2, [0, -.13, 0], { top: .1, tess: 16, colour: '#9FE4FF' });
    bl.ball('brass', .11, [0, -.03, 0], { colour: '#9FE4FF' });
    bl.ball('iron', .07, [0, -.26, 0], { seg: 6, colour: TRIM });
    const chime = bl.finish({ name: 'machine:chime', parent: m.root, at: [.4, 1.45, 0], cast: false });
    const halo = w.halo(head.node, [0, .49, .24], .75);
    return {
      anim({ s, t, dt, calm, flash }) {
        const want = wrap(Math.atan2(s.x - m.x, s.z - m.z) - m.facing);
        head.node.rotation.y = calm ? want : head.node.rotation.y + wrap(want - head.node.rotation.y) * (1 - Math.exp(-6 * dt));
        chime.node.rotation.z = calm ? 0 : Math.sin(t * 17) * .5 * flash;
        const colour = w.lampColour(m, '#CFF2FF');
        head.light('lens', colour, m.stage === 'shut' ? .8 : 1.1);
        halo.show(colour, m.stage === 'shut' ? .25 : .4);
      },
    };
  },

  // a low box with three antennas and seven lamps: coral and blinking while it is shut, green once open
  router(m, w) {
    const b = w.build(), BODY = '#6656C8', TRIM = '#D6CCFF';
    for (const x of [-.68, .68]) for (const z of [-.38, .38]) b.cyl('iron', .15, .12, [x, .06, z], { top: .12, colour: TRIM });
    b.slab('plank', [1.62, .42, .98], [0, .32, 0], { round: .1, bevel: .06, colour: BODY });
    for (const z of [-.44, .44]) b.box('brass', [1.44, .02, .03], [0, .535, z], { colour: TRIM });
    for (let i = -2; i <= 2; i++) b.box('iron', [.08, .016, .5], [i * .2, .535, .06], { colour: DARK, lit: false });
    for (const [i, x] of [[-1, -.55], [0, 0], [1, .55]]) {
      b.cyl('brass', .14, .1, [x, .57, -.3], { colour: TRIM, tess: 10 });
      b.ball('iron', .1, [x, .64, -.3], { seg: 8, colour: BODY });
      b.cyl('iron', .05, 1.26, [x - i * .046, 1.25, -.3], { rot: [0, 0, i * .07], colour: '#9A8CF0', tess: 6 });
      b.ball('brass', .12, [x - i * .092, 1.89, -.3], { seg: 8, colour: TRIM, tone: .35, glow: .6 });
    }
    b.slab('brass', [1.5, .22, .025], [0, .31, .5], { round: .09, bevel: .008, colour: '#1A1C48' });
    for (let i = 0; i < 7; i++) {
      b.torus('iron', .125, .024, [(i - 3) * .2, .31, .517], { rot: [PI / 2, 0, 0], tess: 14, colour: TRIM });
      b.lamp(`led${i}`, w.geo.ball(.095, .095, .07, 8), [(i - 3) * .2, .31, .515]);
    }
    b.box('brass', [.36, .022, .012], [-.5, .465, .494], { colour: TRIM, bevel: 0 });
    for (const x of [-.45, -.15, .15]) b.box('iron', [.16, .1, .02], [x, .3, -.495], { colour: DARK });
    const body = b.finish({ name: 'machine:router', parent: m.root });
    const halo = w.halo(m.root, [0, .34, .62], 1.9);
    return {
      anim({ t, calm }) {
        const shut = m.stage === 'shut', colour = w.lampColour(m);
        let sum = 0;
        for (let i = 0; i < 7; i++) {
          const k = shut ? (calm ? .7 : (t + i * .37) % 1.3 < .35 ? 1.3 : .18) : calm ? 1 : .95 + .2 * Math.sin(t * 3 + i);
          body.light(`led${i}`, colour, k);
          sum += k;
        }
        halo.show(colour, (m.stage === 'done' ? .1 : .3) * Math.min(1, sum / 5));
      },
    };
  },

  // a sweeper: a disc with a lit rim, a dome, two eyes and two brushes that spin, driving its circle. It is not solid, so
  // nothing is in its way. still (switched off): it stands where it is and its light goes out over a second. held: its
  // card is open, and it comes to the middle of its circle and stops, so you see whom the card is about
  vacuum(m, w) {
    const b = w.build(), BODY = '#1F86A8', TRIM = '#CFF6FF';
    b.cyl('iron', 1.5, .18, [0, .14, 0], { tess: 40, colour: BODY });
    b.torus('brass', 1.5, .055, [0, .2, 0], { tess: 40, colour: TRIM });
    b.torus('rope', 1.36, .09, [0, .05, 0], { tess: 36, colour: '#2A4C78' });
    b.cyl('plank', 1.28, .06, [0, .26, 0], { tess: 36, colour: '#17627F' });
    b.lamp('rim', w.geo.torus(1.34, .05, 48), [0, .295, 0]);
    b.cyl('brass', .5, .07, [0, .31, -.06], { tess: 24, colour: BODY });
    b.ball('gloss', [.4, .2, .4], [0, .34, -.06], { seg: 14, colour: '#2BC4E0' });
    b.torus('brass', .43, .02, [0, .35, -.06], { tess: 32, colour: TRIM });
    for (const x of [-.17, .17]) {
      b.torus('brass', .17, .035, [x, .31, .44], { tess: 16, colour: TRIM });
      b.lamp('eyes', w.geo.ball(.12, .08, .12, 8), [x, .31, .44]);
    }
    b.slab('paint', [.44, .26, .06], [0, .3, -.42], { rot: [PI / 2, 0, 0], round: .08, bevel: .015, colour: '#2A70A0' }); // the lid of its bin
    for (let i = 0; i < 3; i++) b.box('iron', [.22, .012, .02], [0, .335, -.38 - i * .045], { colour: DARK, lit: false });
    const body = b.finish({ name: 'machine:vacuum', parent: m.root, cast: false });
    const brushes = [-1, 1].map(side => {
      const r = w.build();
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; r.box('brass', [.28, .012, .018], [Math.cos(a) * .14, 0, Math.sin(a) * .14], { rot: [0, -a, 0], colour: '#9FF2FF', bevel: 0 }); }
      r.cyl('iron', .09, .04, [0, 0, 0], { tess: 8, colour: BODY });
      return r.finish({ name: 'machine:brush', parent: m.root, at: [.58 * side, .045, .5], cast: false });
    });
    const shade = w.shade(m.root, .98, .45);
    const halo = w.halo(m.root, [0, .34, .1], 1.5);
    let at = null, out = m.still ? 1 : 0, wide = DRIVE, high = null; // where on its circle, how far its light has gone out
    const here = { x: m.x, z: m.z };
    return {
      here,
      anim({ t, dt, calm, held }) {
        const still = m.still;
        if (!still) wide = calm ? (held ? 0 : DRIVE) : damp(wide, held ? 0 : DRIVE, held ? 5 : 1.5, dt);
        if (!still) at = t * .45;
        else at ??= t * .45;
        out = !still ? 0 : calm ? 1 : Math.min(1, out + dt);
        here.x = m.x + wide * Math.cos(at);
        here.z = m.z + wide * Math.sin(at);
        // over the higher step while it is on two, and up and down without a jump
        const hx = -Math.sin(at) * .6, hz = Math.cos(at) * .6;
        const floor = Math.max(shown(here.x, here.z), shown(here.x + hx, here.z + hz), shown(here.x - hx, here.z - hz));
        high = high === null || calm ? floor : damp(high, floor, 9, dt);
        m.root.position.set(here.x, high, here.z);
        m.root.rotation.y = held || calm ? 0 : -at; // the way it goes: round
        if (!still && !calm) brushes.forEach((one, i) => { one.node.rotation.y += dt * (i ? -11 : 11); });
        const colour = w.lampColour(m, SKY), lit = 1.25 - 1.15 * out;
        body.light('rim', colour, lit);
        body.light('eyes', colour, lit);
        halo.show(colour, .3 * (1 - out));
        shade.setEnabled(true);
      },
    };
  },

  // the gate into the Cloud: two posts of pale glass, their tops pointed, and a lintel with a cloud on it. Shut: dashes of
  // light run round the doorway. Open: the frame is whole and there is light in the door
  gate(m, w) {
    const b = w.build(), PALE = '#BFD4FF', DEEP = '#34508E', TRIM = '#E8F0FF';
    for (const s of [-1, 1]) {
      b.plate(.94, .94, { x: s * 1.55, colour: DEEP });
      b.slab('stone', [.68, .34, .68], [s * 1.55, .22, 0], { round: .1, bevel: .06, colour: DEEP });
      b.slab('beam', [.42, 4.25, .42], [s * 1.55, 2.5, 0], { round: .08, bevel: .045, colour: PALE, tone: .16 });
      for (const y of [.62, 2.3, 3.85]) b.box('brass', [.5, .08, .5], [s * 1.55, y, 0], { colour: TRIM });
      for (const z of [-.214, .214]) b.box('paint', [.05, 2.9, .008], [s * 1.55, 2.33, z], { colour: '#8FB4FF', bevel: 0 }); // a line of light up each face
      b.cyl('brass', .62, .36, [s * 1.55, 5, 0], { top: 0, tess: 4, rot: [0, PI / 4, 0], colour: PALE });
      b.ball('brass', .12, [s * 1.55, 5.24, 0], { seg: 8, colour: TRIM });
      b.box('beam', [.14, .95, .2], [s * 1.12, 4.1, 0], { rot: [0, 0, s * .78], colour: PALE, tone: .16 });
    }
    b.slab('beam', [3.9, .4, .46], [0, 4.62, 0], { round: .1, bevel: .05, colour: PALE, tone: .16 });
    for (const f of [-1, 1]) { // the cloud, on both sides
      b.slab('brass', [1.04, .52, .05], [0, 4.66, f * .255], { round: .14, bevel: .012, colour: DARK });
      for (const [x, y, d] of [[-.2, 4.62, .22], [0, 4.7, .3], [.21, 4.62, .2]]) b.ball('paint', [d, d * .9, .07], [x, y, f * .29], { colour: TRIM, tone: .4, glow: .7, seg: 10 });
      b.box('paint', [.6, .11, .06], [0, 4.57, f * .29], { colour: TRIM, tone: .4, glow: .7 });
    }
    b.finish({ name: 'machine:gate', parent: m.root });
    // the doorway: 2.44 wide, 4.3 high, seen from both sides
    const path = [[-1.22, 0], [-1.22, 4.3], [1.22, 4.3], [1.22, 0]];
    const dashes = rail(w.B, w.stage.scene, path, .045), run = glow(w.stage, 't10:dashes', 2, w.B.Constants.ALPHA_COMBINE);
    dashes.material = run;
    dashes.parent = m.root;
    const f = w.build();
    path.slice(1).forEach((to, i) => {
      const from = path[i], up = from[0] === to[0], long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      f.lamp('frame', w.geo.box(up ? .11 : long + .11, up ? long : .11, .11, { bevel: .02 }), [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, 0]);
    });
    const frame = f.finish({ name: 'machine:frame', parent: m.root, cast: false });
    const door = w.B.MeshBuilder.CreatePlane('machine:door', { width: 2.55, height: 4.3 }, w.stage.scene), veil = glow(w.stage, 't10:veil', 3, w.B.Constants.ALPHA_ADD);
    door.material = veil;
    door.parent = m.root;
    door.position.set(0, 2.17, 0);
    door.isPickable = false;
    return {
      anim({ t, far, calm, flash }) {
        const open = m.stage !== 'shut', near = Math.max(1 - sm(40, 50, far), flash); // a flash shows from anywhere
        frame.setEnabled(open);
        door.setEnabled(open);
        dashes.setEnabled(!open && near > 0);
        if (open) {
          frame.light('frame', WARM, 1.05 + .5 * flash + (calm ? 0 : .08 * Math.sin(t * 2)));
          veil.setFloat('uA', .85 + (calm ? 0 : .12 * Math.sin(t * 2)));
          return;
        }
        run.setFloat('uA', near);
        run.setFloat('uB', 1.15 + 2.4 * flash);
        run.setFloat('uRun', calm ? 0 : -t * .55);
      },
    };
  },

  // a lemonade stall: a counter with a slice of lemon on it, two posts, an awning in seven stripes, lemons, two glasses
  // and a jar with six small lights that drift. done: the awning in shade and the jar empty. Its customers: tirza.js
  stall(m, w) {
    const b = w.build(), BLUE = '#2C78A8', TRIM = '#C4EAFF', LEMON = '#FFE45C';
    b.plate(2.86, 1.36, { colour: '#1D5274' });
    b.slab('plank', [2.4, .9, .82], [0, .5, 0], { round: .06, bevel: .035, colour: BLUE });
    b.box('beam', [2.62, .09, 1.02], [0, 1, 0], { colour: TRIM });
    for (const x of [-.8, .8]) b.slab('paint', [.62, .6, .03], [x, .52, .42], { round: .06, bevel: .01, colour: '#215E86' });
    for (const [d, thick] of [[.56, .045], [.45, .016]]) b.torus('brass', d, thick, [0, .52, .43], { rot: [PI / 2, 0, 0], tess: 32, colour: LEMON });
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; b.box('brass', [.19, .016, .012], [Math.cos(a) * .115, .52 + Math.sin(a) * .115, .43], { rot: [0, 0, a], colour: '#FFF1A8', bevel: 0 }); }
    b.ball('brass', .075, [0, .52, .43], { colour: LEMON, seg: 8 });
    for (const x of [-1.27, 1.27]) {
      b.box('beam', [.1, 2.66, .1], [x, 1.33, -.42], { colour: TRIM });
      b.ball('brass', .17, [x, 2.73, -.42], { seg: 10, colour: '#FFF1A8', tone: .4, glow: .45 });
      b.box('beam', [.07, .07, 1.2], [x, 2.44, .1], { rot: [.253, 0, 0], colour: TRIM });
    }
    b.cyl('brass', .66, .05, [-.55, 1.07, .12], { tess: 24, colour: TRIM });
    b.cyl('plank', .62, .05, [.6, 1.07, .08], { tess: 20, colour: TRIM });
    for (let i = 0; i < 5; i++) b.ball('gloss', [.17, .13, .13], [.42 + (i % 3) * .17 + (i > 2 ? .09 : 0), 1.155 + (i > 2 ? .11 : 0), .06 + (i % 2) * .05], { colour: LEMON, tone: .42, glow: .35, rot: [0, i * .9, .2], seg: 10 });
    for (const x of [.02, .2]) {
      b.cyl('glass', .11, .17, [x, 1.13, .34], { top: .14, colour: '#FFF1A8', tess: 14 });
      b.cyl('gloss', .1, .1, [x, 1.105, .34], { top: .12, colour: LEMON, tone: .3, glow: .45, tess: 14 });
      b.cyl('paint', .014, .2, [x + .03, 1.25, .34], { rot: [0, 0, -.35], colour: '#FF6F7A', tess: 6 });
    }
    b.add('glass', w.geo.lathe([[.001, 0], [.26, .008], [.3, .06], [.3, .46], [.26, .53], [.2, .58]], 24), [-.55, 1.095, .12], { colour: '#CFEFFF' });
    for (const [d, y, thick] of [[.6, .05, .022], [.6, .46, .022], [.4, .58, .04]]) b.torus('brass', d, thick, [-.55, 1.095 + y, .12], { tess: 28, colour: '#E8F8FF' });
    b.finish({ name: 'machine:stall', parent: m.root });
    // the awning: higher at the back, its front edge scalloped
    const a = w.build(), tilt = Math.atan2(.35, 1.35);
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * .405, colour = i % 2 ? '#E6EEFF' : LEMON;
      a.box('knit', [.41, .045, 1.42], [x, 2.53, .08], { rot: [tilt, 0, 0], colour, tone: .24, glow: .22 });
      a.add('knit', w.geo.scallop(.2, .2), [x, 2.35, .775], { colour, tone: .3, glow: .34 });
    }
    const awning = a.finish({ name: 'machine:awning', parent: m.root, own: true });
    const drifting = w.motes(m.root, 6, .1, '#FFD36E', 1.3);
    const halo = w.halo(m.root, [-.55, 1.37, .2], 1.3);
    const people = customers(m, w);
    return {
      anim(args) {
        const { t, calm } = args, done = m.stage === 'done';
        people.anim(args);
        awning.dim(done ? .36 : 1);
        drifting.mesh.setEnabled(!done);
        halo.show('#FFC45A', done ? 0 : .32);
        if (done) return;
        for (let i = 0; i < 6; i++) {
          const spin = i * 1.047 + (calm ? 0 : t) * (i % 2 ? .55 : -.4), r = i % 2 ? .17 : .08;
          drifting.place(i, -.55 + r * Math.cos(spin), 1.19 + .072 * i + (calm ? 0 : .03 * Math.sin(t * 1.4 + i * 2)), .12 + r * Math.sin(spin));
        }
      },
    };
  },

  // three sticks with a fat sock on each, button eyes and a ribbed cuff. Each sways in its own time, and within 10 m all
  // three turn to you at once. done: only the sticks
  socks(m, w) {
    const b = w.build(), CREAM = '#E8E4FF';
    const three = [['#FF6FD8', -.7, 1.35, 0, -1.1], ['#4FC4F2', 0, 1.75, 2.2, .5], ['#FFD83D', .7, 1.1, 4.1, 1.4]];
    for (const [colour, x] of three) {
      b.cyl('stone', .32, .16, [x, .05, 0], { top: .22, tess: 9, colour: '#3D5C9A' });
      b.cyl('brass', .065, 1.46, [x, .76, 0], { top: .05, tess: 8, colour: '#BFD0FF' });
      b.torus('brass', .2, .03, [x, .13, 0], { tess: 14, colour });
      b.cyl('brass', .1, .07, [x, 1.3, 0], { tess: 10, colour: '#E8F0FF' });
    }
    b.finish({ name: 'machine:sticks', parent: m.root });
    const socks = three.map(([colour, x, speed, phase, away]) => {
      const s = w.build(), along = w.along([1, -.3, .1]);
      const on = k => [along.dir.x * k, .17 + along.dir.y * k, along.dir.z * k], wool = { colour, tone: .3, glow: .3 }, pale = { colour: CREAM, tone: .3, glow: .3 };
      s.capsule('knit', .15, .6, [0, .33, 0], wool);                                                        // the leg
      s.capsule('knit', .135, .51, on(.12), { ...wool, quat: along.quat });                                 // the foot
      s.ball('knit', .215, [-.07, .12, 0], pale);                                                           // the heel
      s.ball('knit', .285, on(.25), pale);                                                                  // the toe
      s.cyl('knit', .316, .17, [0, .555, 0], { ...pale, top: .33, tess: 24 });                              // the cuff
      for (const y of [.52, .59]) s.torus('knit', .336, .03, [0, y, 0], { colour, tess: 26, tone: .5, glow: .6 });
      for (const ex of [-.068, .068]) {                                                                     // button eyes
        s.cyl('gloss', .13, .035, [ex, .4, .152], { rot: [PI / 2, 0, 0], colour: '#FFFFFF', tone: .5, glow: .9, tess: 18 });
        s.cyl('gloss', .062, .045, [ex, .397, .158], { rot: [PI / 2, 0, 0], colour: DARK, tess: 14 });
        s.ball('gloss', .018, [ex + .014, .413, .184], { colour: '#FFFFFF', tone: .9, glow: 1, seg: 5 });     // with a glint
      }
      const node = s.finish({ name: 'machine:sock', parent: m.root, at: [x, 1.24, 0], cast: false }).node;
      node.rotation.y = away;
      return { node, x, speed, phase, away };
    });
    w.shade(m.root, 1.05, .28);
    return {
      anim({ s, t, dt, calm, near }) {
        const close = near < 10, cos = Math.cos(m.facing), sin = Math.sin(m.facing);
        for (const one of socks) {
          one.node.setEnabled(m.stage !== 'done');
          if (calm) { one.node.rotation.set(0, 0, 0); continue; }
          const want = close ? wrap(Math.atan2(s.x - m.x - one.x * cos, s.z - m.z + one.x * sin) - m.facing) : one.away;
          one.node.rotation.y += wrap(want - one.node.rotation.y) * (1 - Math.exp(-7 * dt));
          one.node.rotation.x = .06 * Math.sin(t * one.speed * .7 + one.phase);
          one.node.rotation.z = .12 * Math.sin(t * one.speed + one.phase);
        }
      },
    };
  },

  // you, a third of the size, over its stand: a gold ball and two thin dotted rings. It bobs, turns to you, and hops
  // when you are within 8 m. still (asleep): it sits on the stand, dim, its rings lying round it, and breathes slowly
  little(m, w) {
    const B = w.B, lift = m.flat === null ? 0 : m.flat - .27 - m.ground; // on a plinth: its stand is the plate
    const self = new B.TransformNode('machine:little', w.stage.scene);
    self.parent = m.root;
    const ball = B.MeshBuilder.CreateSphere('machine:ember', { diameter: .56, segments: 24 }, w.stage.scene);
    ball.parent = self;
    ball.isPickable = false;
    const ember = glow(w.stage, 't10:ember', 1);
    ball.material = ember;
    const face = w.build();
    for (const x of [-.085, .085]) face.lamp('eyes', w.geo.ball(.06, .09, .04, 8), [x, .035, .268]);
    const eyes = face.finish({ name: 'machine:eyes', parent: self, cast: false });
    eyes.light('eyes', '#3A1D08', 1);
    const orbits = [[.47, [0, .86, .5]], [.4, [.8, .55, .25]]].map(([radius, toward]) => {
      const r = w.build();
      r.lamp('ring', w.geo.dashes(radius, .014, 16, .5), [0, 0, 0]);
      const made = r.finish({ name: 'machine:orbit', parent: self, cast: false });
      return { made, awake: w.facing(toward) };
    });
    const flatly = w.facing([0, 1, 0]);
    const halo = w.halo(self, [0, 0, 0], 1.6);
    const shade = w.shade(m.root, .5, .3, .28 + lift);
    return {
      anim({ s, t, dt, calm, near }) {
        const still = m.still;
        ember.setFloat('uA', still ? .42 : 1);
        eyes.setEnabled(!still);
        halo.show('#FFB84D', still ? .12 : .36);
        for (const o of orbits) {
          o.made.node.rotationQuaternion ??= o.awake.clone();
          o.made.node.rotationQuaternion.copyFrom(still ? flatly : o.awake);
          if (!still && !calm) o.made.node.rotationQuaternion.multiplyInPlace(B.Quaternion.RotationAxis(w.Z, t * .5));
          o.made.node.position.y = still ? -.2 : 0;
          o.made.light('ring', still ? '#C9781C' : '#FFEBC2', 1);
        }
        if (calm || still) self.rotation.y = 0;
        else self.rotation.y += wrap(Math.atan2(s.x - m.x, s.z - m.z) - m.facing - self.rotation.y) * (1 - Math.exp(-7 * dt));
        const beat = (t % 1.5) / .5, hop = !still && !calm && near < 8 && beat < 1 ? Math.sin(PI * beat) : 0;
        const wide = still && !calm ? 1 + .06 * Math.sin(t * 1.5) : 1 - .07 * hop;
        self.scaling.set(wide, still ? wide * .92 : 1 + .12 * hop, wide);
        self.position.y = lift + (still ? .54 : 1.1 + (calm ? 0 : .06 * Math.sin(t * 2.2)) + .32 * hop);
        shade.setEnabled(true);
      },
    };
  },

  // the box of the last day, on its step: a crate of glass, a dark hole in its side and a hat on top. It breathes, fast
  box(m, w) {
    const step = w.build(), STONE = '#40589C', GLASS = '#3B6FC8', BEAM = '#2E4E9A', EDGE = '#BFE0FF';
    step.plate(2.02, 1.72, { colour: STONE });
    step.slab('stone', [1.82, .24, 1.52], [0, .15, 0], { round: .06, bevel: .04, colour: STONE });
    step.finish({ name: 'machine:step', parent: m.root });
    const b = w.build();
    b.box('plank', [1.48, 1.18, 1.18], [0, .59, 0], { colour: GLASS });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('beam', [.13, 1.22, .13], [x * .72, .6, z * .57], { colour: BEAM });
    for (const y of [.05, 1.15]) {
      for (const z of [-1, 1]) b.box('beam', [1.54, .11, .11], [0, y, z * .575], { colour: BEAM });
      for (const x of [-1, 1]) b.box('beam', [.11, .11, 1.24], [x * .725, y, 0], { colour: BEAM });
    }
    for (const x of [-1, 1]) b.box('beam', [.045, .12, 1.5], [x * .752, .6, 0], { rot: [.66, 0, 0], colour: BEAM });
    for (const y of [.24, .96]) {
      b.box('iron', [1.3, .018, .012], [0, y, .596], { colour: EDGE, bevel: 0 });
      for (const x of [-.55, -.3, .05, .55]) b.ball('brass', .045, [x, y, .605], { seg: 6, colour: EDGE });
    }
    b.cyl('paint', .22, .02, [.34, .6, .596], { rot: [PI / 2, 0, 0], colour: '#030208', tess: 24 });
    b.torus('brass', .245, .045, [.34, .6, .603], { rot: [PI / 2, 0, 0], tess: 28, colour: '#E8F6FF' });
    const crate = b.finish({ name: 'machine:box', parent: m.root, at: [0, .27, 0], cast: false, own: true });
    const h = w.build(), NAVY = '#2A3FB0', BAND = '#8FA2FF';
    h.cyl('gloss', 1.2, .05, [0, .025, 0], { colour: NAVY, tess: 32 });
    h.torus('brass', 1.2, .03, [0, .048, 0], { tess: 40, colour: BAND });
    h.cyl('gloss', .66, .42, [0, .255, 0], { top: .58, colour: NAVY, tess: 28 });
    h.cyl('brass', .668, .11, [0, .11, 0], { top: .655, tess: 28, colour: BAND });
    h.torus('brass', .58, .026, [0, .465, 0], { tess: 28, colour: BAND });
    const hat = h.finish({ name: 'machine:hat', parent: m.root, at: [0, 1.5, 0], cast: false, own: true });
    hat.node.rotation.set(.1, 0, -.09);
    return {
      anim({ t, calm }) {
        const beat = calm ? 0 : Math.sin(t * 8.2);
        crate.node.scaling.set(1 - .018 * beat, 1 + .04 * beat, 1 - .018 * beat);
        hat.node.position.y = .27 + 1.22 * crate.node.scaling.y + .02;
        const dim = m.stage === 'done' ? .5 : 1;
        crate.dim(dim);
        hat.dim(dim);
      },
    };
  },

  // the old stone of the first day's last line: fifteen lights lie under it in a row. The block itself stands only where
  // the thing NEVER LIE does not already (view/home/props.js). Taken: they fly up into you
  stone(m, w) {
    const rock = w.build();
    SHAPES.stone(rock);
    const block = rock.finish({ name: 'machine:stone', parent: m.root, at: [0, 1.05, 0] });
    const lights = w.motes(m.root, 15, .11, '#FFC86A', 1.5), row = Array.from({ length: 15 }, (_, i) => [(i - 7) * .12, .08, .68]);
    let gone = 0; // s since you took them
    const lay = k => row.forEach(([x, y, z], i) => lights.place(i, x, y, z, k));
    lay(1);
    return {
      leave() { gone = 1e-3; },
      anim({ s, t, dt, calm }) {
        block.setEnabled(!m.under);
        block.node.position.y = 1.05 + (calm ? 0 : .05 * Math.sin(t * 2.1));
        if (!gone) {
          row.forEach(([x, y, z], i) => lights.place(i, x, y, z, calm ? 1 : .85 + .25 * Math.sin(t * 2.6 + i * .9)));
          return;
        }
        gone += dt;
        const to = [s.x - m.x, s.y + 1.2 - m.root.position.y, s.z - m.z], cos = Math.cos(m.facing), sin = Math.sin(m.facing);
        const mine = [to[0] * cos - to[2] * sin, to[1], to[0] * sin + to[2] * cos]; // where you are, as the stone has it
        row.forEach((from, i) => {
          const k = calm ? 1 : Math.max(0, Math.min(1, gone * 1.6 - i * .04)), e = k * k * (3 - 2 * k);
          lights.place(i, ...from.map((v, j) => lerp(v, mine[j], e) + (j === 1 ? 1.4 * Math.sin(Math.PI * e) : 0)), k < 1 ? 1 : 0);
        });
        if (gone < 1.6) return;
        gone = 0;
        lay(1);
        return false;
      },
    };
  },

  phone, heap, teller, parts,
};

export function createMachines(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, w = workshop(stage, kit);
  const all = new Map(), solids = [];
  const hoops = createHoops(stage, 24, { calm });
  let flags = {}, clock = 0, carded = false, first = true, shadowing = false;

  // white while it flashes, else coral while shut (red if you were seen there) and its own colour once open; dim when done
  w.lampColour = (m, open = GREEN) => {
    const k = m.stage === 'shut' ? 0 : m.k, red = m.red && m.stage === 'shut';
    let c = w.rgb(red ? RED : SHUT).map((v, i) => lerp(v, w.rgb(open)[i], k));
    if (red && m.blink > 0) c = c.map(v => v * ((m.blink * 3) % 1 < .5 ? .12 : 1.7));
    if (m.stage === 'done') c = c.map(v => v * .42);
    if (m.flashNow) c = c.map(v => lerp(v, 1.35, m.flashNow));
    return c;
  };

  function make(t) {
    const size = SIZE[t.prop] ?? { top: 2 }, gate = t.prop === 'gate';
    const [x, z] = gate ? GATE : t.at; // the gate is drawn in the cloud's wall, not at its spot
    const flat = size.plinth ? flatOf(t.at, t.y ?? null) : null; // the top of the plate it lies on
    const ground = t.y ?? flat ?? (size.foot ? highest(x, z, size.foot) : shown(x, z)), floor = t.y ?? heightAt(x, z); // drawn, and stood on
    const facing = gate ? Math.atan2(t.at[0] - GATE[0], t.at[1] - GATE[1]) : size.face ? Math.atan2(size.face[0] - x, size.face[1] - z) : 0;
    const root = new B.TransformNode(`machine:${t.id}`, stage.scene);
    root.position.set(x, ground, z);
    root.rotation.y = facing;
    root.computeWorldMatrix(true);
    const m = {
      id: t.id, prop: t.prop, at: t.at, x, z, ground, floor, flat: flatOf(t.at, t.y ?? null), facing, size, root, sprite: createTag('', 'machine'),
      present: false, stage: t.stage, how: null, still: false, k: t.stage === 'shut' ? 0 : 1, ping: 0, flashNow: 0, text: '', time: 0,
    };
    try {
      m.built = BUILD[t.prop]?.(m, w) ?? {};
    } catch (e) { // one that cannot be built is said, and the others stand
      console.error(`machines.js, ${t.prop}: ${e?.stack ?? e}`);
      m.built = {};
    }
    m.solids = solidsOf(m);
    return m;
  }
  // one of its own that throws is said once and not asked again: the game runs on
  function run(m, what, ...args) {
    try {
      return m.built[what]?.(...args);
    } catch (e) {
      console.error(`machines.js, ${m.prop}.${what}: ${e?.stack ?? e}`);
      m.built[what] = undefined;
    }
  }
  // a thing that is not there any more: what it does on its way out, if anything
  function goes(m) {
    const off = (m.prop === 'teller' && flags.did_tell && !flags.friday) || (m.prop === 'heap' && flags.did_heap) || (m.prop === 'stone' && flags.did_stoneLights);
    if (!off || first || !m.built.leave) return;
    m.leaving = true;
    run(m, 'leave');
  }
  // the stick of the heap stands when the heap is gone, if you made that the rule
  const stick = () => Boolean(flags.ruleStick && flags.did_heap && !flags.friday);
  const visible = m => m.present || Boolean(m.leaving) || (m.prop === 'heap' && stick());

  const api = {
    solids, // one list, kept and refilled by set(); play.js adds them to what the feet know
    // things: game.things(). f: game.state.flags (her battery is in them)
    set(things, f = {}) {
      flags = f;
      const was = new Set([...all.values()].filter(m => m.present));
      for (const m of all.values()) m.present = false;
      solids.length = 0;
      const dusty = things.some(t => t.id === 'dusty'); // the same robot as at the vacuum's spot: it is drawn once
      for (const t of things) {
        if (!t.prop || !SIZE[t.prop]) continue;
        if (dusty && t.id === 'vacuum') continue;
        let m = all.get(t.id);
        if (!m) all.set(t.id, (m = make(t)));
        else if (m.stage === 'shut' && t.stage !== 'shut') m.ping = 1; // it has just opened
        m.stage = t.stage;
        m.how = t.how ?? null; // 'ask', 'hack', or null while it is shut
        m.still = Boolean(t.still);
        m.under = t.prop === 'stone' && things.some(o => o.item && o.shape === 'stone' && Math.hypot(o.at[0] - t.at[0], o.at[1] - t.at[1]) < 1);
        m.present = true;
        m.leaving = false;
        if (!was.has(m)) {
          run(m, 'sits');
          w.recast(m.root); // the map is drawn anew, with its shadow
        }
        const text = m.under ? '' : t.level == null ? t.label ?? '' : `${t.label} ${t.level}`; // the thing on it says its name
        m.text = text;
        m.sprite.say(text);
        m.sprite.element.classList.toggle('shut', t.stage === 'shut' && t.level != null);
        solids.push(...m.solids);
      }
      // the stick of the heap stands even if the heap was never seen
      if (stick() && !all.has('heap')) all.set('heap', make({ id: 'heap', prop: 'heap', at: [26, -92], stage: 'done' }));
      for (const m of all.values()) {
        if (!m.present && was.has(m)) goes(m);
        if (m.prop === 'heap') run(m, 'stands', m.present, stick() && !m.present, Boolean(m.leaving));
        run(m, 'set', f);
        m.root.setEnabled(visible(m));
        // the beam of view/home/props.js begins above it
        if (m.present) tops.set(m.id, { x: m.at[0], z: m.at[1], top: m.ground + (m.size.tall ?? m.size.top), r: m.size.hoop ?? 1.3, floor: m.flat });
        else {
          m.sprite.visible = false;
          tops.delete(m.id);
        }
      }
      first = false;
    },
    // a lock you can try from now on: it lights up once, its name with it, and a ripple runs from its foot
    flash(id) {
      const m = all.get(id);
      if (!m?.present) return;
      m.ping = 1;
      m.sprite.element.classList.add('flash');
      setTimeout(() => m.sprite.element.classList.remove('flash'), 1500);
      if (!calm) ring(m.x, m.z, 9, m.time);
    },
    // somebody saw you try this lock: "A small red light." Without blinking with reduced motion
    seen(id) {
      const m = all.get(id);
      if (!m) return;
      m.red = true;
      m.blink = calm ? 0 : BLINK;
    },
    take() { return false; }, // nothing is carried away from a machine
    names: () => [...all.values()].filter(m => m.present && m.text).map(m => ({ id: m.id, sprite: m.sprite })),
    // s: the walker as drawn; mine: the thing whose card is open
    update(s, dt, _, mine = null) {
      clock += dt;
      carded = Boolean(mine);
      const t = calm ? 0 : clock, e = stage.eye;
      hoops.clear();
      for (const m of all.values()) {
        if (!visible(m)) continue;
        const far = Math.hypot(m.x - e.x, m.ground - e.y, m.z - e.z);
        const show = shadowing || far < (m.size.show ?? 100);
        if (m.root.isEnabled() !== show) m.root.setEnabled(show);
        m.time = s.time ?? clock;
        const target = m.stage === 'shut' ? 0 : 1;
        m.k = calm ? target : damp(m.k, target, 4, dt);
        m.ping = Math.max(0, m.ping - dt / FLASH);
        if (m.blink > 0) m.blink = Math.max(0, m.blink - dt);
        // up at once and slowly away, or just on and off with reduced motion
        m.flashNow = m.ping && (calm ? 1 : Math.min(1, (1 - m.ping) / .12) * Math.min(1, m.ping / .6));
        if (show || m.leaving) {
          const near = Math.abs(s.y - m.ground) < 3.5 ? Math.hypot(s.x - m.x, s.z - m.z) : Infinity;
          const more = run(m, 'anim', { s, t, dt, calm, far, near, held: m.id === mine, carded, flash: m.flashNow });
          if (m.leaving && more === false) {
            m.leaving = false;
            if (m.prop === 'teller' || m.prop === 'stone') m.root.setEnabled(false);
          }
        }
        const at = m.built.here ?? m;
        if (m.present && m.how && m.size.hoop) hoops.add(at.x, at.z, m.size.hoop, m.how === 'ask' ? LET_IN : FORCED, m.k, { y: m.flat });
        if (m.present && m.text) hang(m.sprite, stage, at.x, (m.built.here ? m.root.position.y : m.ground) + m.size.top + (m.size.above ?? 1), at.z, 1);
      }
      hoops.done();
    },
  };
  // the one shadow map is drawn with everything that stands, near or far
  stage.onShadows(on => {
    shadowing = Boolean(on);
    if (on) for (const m of all.values()) m.root.setEnabled(visible(m));
  });
  return api;
}
