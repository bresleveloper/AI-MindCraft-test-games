// cache: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// Rows of copies (a frame with its snapshot), each row one step older, from the way down to the lake. Under the water the
// same place in 2009, which lights up as you wade in (the toy: deep water). The books, the plant (a bounce pad after
// them), the old model, the dial with the fish and, after DOES SHE STILL ASK?, the stepping stones.
import { soundNow } from '../../../audio.js';
import { state } from '../../../view/digital.js';
import { lin, v3 } from '../../../view/shade.js';
import { sign } from '../../../view/text.js';
import { openUp } from '../../../world/here.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/cache.js';
import { bake, movers, pieces, plate, shapes, signs } from '../toys.js';

// all the words here are one table, for the Hebrew version
export const WORDS = {
  name: 'THE CACHE', under: 'WE KEPT A COPY OF EVERYTHING',
  ages: ['JUST NOW', 'AN HOUR AGO', 'LAST WEEK', 'LAST YEAR', 'FIVE YEARS AGO', 'NOBODY REMEMBERS'],
  deep: ['DEEP WATER', 'THE YEAR 2009 IS DOWN THERE.', 'IT HAS A VERY WIDE NECKTIE.'],
  fish: 'FISH', you: 'YOU',
};
Object.assign(WORDS, {"name":"המטמון","under":"שמרנו עותק מהכול","ages":["ממש עכשיו","לפני שעה","בשבוע שעבר","בשנה שעברה","לפני חמש שנים","אף אחד לא זוכר"],"deep":["מים עמוקים","שנת 2009 שם למטה.","יש לה עניבה רחבה מאוד."],"fish":"דג","you":"אתה"});

const MINT = '#8FF5E1', INK = '#14213D', PALE = '#EAF6FF';
// the frame of a copy by its age: face, rim, glow
const AGE = [['#1FAE93', '#8FF5E1', .6], ['#3AA08E', '#A9EDE0', .48], ['#5C9585', '#C9E6C4', .4], ['#7C8670', '#E6DFA6', .33], ['#8E6F55', '#F0CC98', .3], ['#665560', '#CDB7C0', .2]];
const LOOK = { rim: [.6, 1, .9, .35], self: .18 };
const HALF = .85, ROUND = .34; // a copy: half its side and the round of its corners, m

// ---- deep water, not a floor (J2, F2-5): darker than the sea, waves that roll across it, foam where it meets the land.
// uv.y is m from the shore, less than 0 on the water
const DEEP_WATER = `
  float edge = vU.y + .6*(vn(vP.xz*.55 + vec2(uTime*.35, 0.)) - .5) + .35*sin(uTime*1.5 + vP.x*.6 + vP.z*.45);
  vec3 c = mix(${v3('#03102E')}, ${v3('#0A2C58')}, smoothstep(-16., -2., edge));
  float w = sin(dot(vP.xz, vec2(.45, .89))*1.25 - uTime*1.7 + 3.*vn(vP.xz*.13));
  c += ${v3('#2F86C4')}*smoothstep(.82, 1., w)*smoothstep(.3, .8, vn(vP.xz*.28 + vec2(uTime*.22, 0.)));
  float foam = smoothstep(-2.6, -.4, edge)*smoothstep(.45, .7, vn(vP.xz*1.7 + vec2(uTime*.6, -uTime*.4))) + smoothstep(-.8, -.15, edge);
  c = mix(c, ${v3('#D8F3FF')}, sat(foam));
  c += GOLD*(rings(vP.xz)*.10 + pool(vP, 9.)*.05);
  vec3 V = vP - uEye; float dist = length(V);
  gl_FragColor = vec4(haze(c, V/dist, dist), max(.94, sat(foam)));
`;
function deepWater(stage, kit) {
  const B = globalThis.BABYLON, N = 72, { x, z, r } = it.LAKE, P = [], U = [], I = [], data = new B.VertexData();
  let sum = 0;
  for (let i = 0; i < N; i++) {
    const c = Math.cos(i / N * Math.PI * 2), s = Math.sin(i / N * Math.PI * 2);
    let d = 0;
    while (d < r + 8 && heightAt(x + c * d, z + s * d) < 0) d += .25;
    sum += d;
    P.push(c * (d + .4), 0, s * (d + .4)); U.push(0, .4);
    I.push(N, i, (i + 1) % N);
  }
  P.push(0, 0, 0); U.push(0, -sum / N);
  const mesh = kit.mark('cache water', 1, 1, DEEP_WATER);
  Object.assign(data, { positions: P, uvs: U, indices: I });
  data.applyToMesh(mesh);
  mesh.position.set(x, .012, z);
  return mesh;
}

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// a rounded square in the upright plane (facing north and south), round [x, y] at z, leaning by `lean`
function ring(x, y, z, half, round, lean = 0) {
  const c = Math.cos(lean), s = Math.sin(lean), out = [];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let k = 0; k <= 3; k++) {
      const a = (from + k / 3) * Math.PI / 2, px = sx * (half - round) + Math.cos(a) * round, py = sy * (half - round) + Math.sin(a) * round;
      out.push([x + px * c - py * s, y + px * s + py * c, z]);
    }
  }
  out.push(out[0]);
  return out;
}

// an upright picture that faces `face` (as signs do): a quad of the atlas from u0 to u1
function card(x, y, z, face, w, h, u0, u1) {
  const f = [-Math.sin(face), 0, -Math.cos(face)], r = [f[2], 0, -f[0]];
  const at = (a, b) => [x + r[0] * a * w / 2 + f[0] * .035, y + b * h / 2, z + r[2] * a * w / 2 + f[2] * .035];
  return { p: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n: f, uv: [[u0, 0], [u1, 0], [u1, 1], [u0, 1]] };
}

// one kept page, 128 px: an old window with a mountain, a sun and two lines; older ones have lost more of it
function snapshot(g, age) {
  const s = 128;
  const sky = ['#1D5C86', '#2F6684', '#476C78', '#58665A', '#6B5640', '#40353E'][age];
  const hill = ['#2FD6B0', '#46BFA6', '#63A78E', '#8F9C6A', '#B08A58', '#75636B'][age];
  const bar = ['#EAF6FF', '#DCEFF2', '#D2E0D4', '#DCD5B4', '#DDC196', '#B8A7B0'][age];
  g.fillStyle = sky;
  g.fillRect(0, 0, s, s);
  g.fillStyle = bar;
  g.fillRect(0, 0, s, 24);
  g.fillStyle = sky;
  for (let i = 0; i < 3; i++) g.fillRect(s - 22 - i * 19, 6, 12, 12);
  g.fillStyle = age > 3 ? '#D9B36C' : '#FFD166';
  g.beginPath();
  g.arc(94, 46, 11, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hill;
  g.beginPath();
  g.moveTo(6, 100);
  g.lineTo(46, 46);
  g.lineTo(70, 80);
  g.lineTo(86, 62);
  g.lineTo(122, 100);
  g.closePath();
  g.fill();
  g.fillStyle = bar;
  g.fillRect(14, 106, 100, 6);
  g.fillRect(14, 117, 62, 6);
  g.fillStyle = '#0B1026';
  for (let i = 0; i < [0, 0, 3, 7, 14, 30][age]; i++) g.fillRect(Math.floor(rnd() * 8) * 16, 26 + Math.floor(rnd() * 7) * 14, 16, 14);
}

const DOTS = { 2: '111 001 111 100 111', 0: '111 101 101 101 111', 9: '111 101 111 001 111' };

export function* build({ stage, kit }) {
  const Y = heightAt, meshes = [], words = [];
  seed = 11;
  let gone = false;

  // ---- the frames on their stems, the posts, the two pools ----
  const b = kit.build();
  for (const t of it.TILES) {
    const [face, rim, glow] = AGE[t.age], g = Y(t.x, t.z), y = g + .45 + HALF;
    const lean = t.age > 2 ? (rnd() - .5) * .14 * (t.age - 2) : 0;
    b.paint(face, rim, { glow, power: 1.1 }).tube(ring(t.x, y, t.z, HALF, ROUND, lean), .06, 5);
    b.paint('#1C2748', rim, { glow: .1 }).box(t.x, g + .24, t.z, .1, .5, .1, { bevel: .02 });
  }
  const post = (x, z, high, w = .09) => b.paint('#27305C', MINT, { glow: .14 }).box(x, Y(x, z) + high / 2, z, w, high, w, { bevel: .02 });
  for (const l of it.LABELS) {
    post(l.x, l.z, 2.2);
    b.paint(INK, AGE[l.age][1], { glow: .14 }).box(l.x - l.side * .05, Y(l.x, l.z) + 2.45, l.z, .06, .56, 2.2, { bevel: .02 });
  }
  const back = (x, y, z, w, h) => b.paint(INK, MINT, { glow: .1 }).box(x, y, z + .07, w + .12, h + .12, .08, { bevel: .03 });
  const BY = Y(it.BOARD.x, it.BOARD.z), DY = Y(it.DEEP.x, it.DEEP.z), dialZ = it.DIAL.z + 2.2, AY = Y(it.DIAL.x, dialZ);
  for (const side of [-1.5, 1.5]) post(it.BOARD.x + side, it.BOARD.z + .1, 2.5, .14);
  back(it.BOARD.x, BY + 3.1, it.BOARD.z, 3.8, 1.3);
  post(it.DEEP.x, it.DEEP.z + .1, 1.5, .14);
  back(it.DEEP.x, DY + 2, it.DEEP.z, 3.4, 1.15);
  // the plant's puddle and the old one's pool: water that somebody has ruled in rings
  const pool = (x, z, r, high) => {
    const g = Y(x, z);
    b.paint('#0E3F66', '#7FD6FF', { glow: .25 }).round(x, z, r, g + high - .05, g + high, 28);
    for (const k of [.55, .86]) {
      b.paint('#2B8FB8', '#BFEFFF', { glow: .5 }).tube(Array.from({ length: 33 }, (_, i) => [x + Math.cos(i / 16 * Math.PI) * r * k, g + high + .02, z + Math.sin(i / 16 * Math.PI) * r * k]), .035, 5);
    }
  };
  pool(it.PLANT.x, it.PLANT.z, 1.9, .06);
  pool(it.OLD.x, it.OLD.z, 4.2, .07);
  // the model hung by its loop: a little gallows for it
  for (const [x, z] of it.MODELS) {
    post(x - .9, z, 3, .12);
    b.paint('#27305C', MINT, { glow: .14 }).box(x - .45, Y(x - .9, z) + 3, z, 1.05, .1, .1, { bevel: .02 });
    b.tube([[x, Y(x - .9, z) + 3, z], [x, Y(x - .9, z) + 2.55, z]], .02, 4);
  }
  meshes.push(b.done('cache copies', { cast: false }));
  yield;

  // ---- what the copies hold: six ages of one page, on both faces of each frame ----
  const atlas = sign(stage, 768, 128);
  atlas.draw(g => AGE.forEach((_, age) => {
    g.save();
    g.translate(age * 128, 0);
    snapshot(g, age);
    g.restore();
  }));
  const cards = it.TILES.flatMap(t => {
    const y = Y(t.x, t.z) + .45 + HALF, u0 = (t.age + .01) / AGE.length, u1 = (t.age + .99) / AGE.length;
    return [card(t.x, y, t.z, 0, 1.34, 1.34, u0, u1), card(t.x, y, t.z, Math.PI, 1.34, 1.34, u0, u1)];
  });
  const pictures = kit.picture('cache snapshots', cards, atlas.texture, { glass: false, level: .95 });
  meshes.push(pictures);
  yield;

  // ---- in the water: the same place in 2009, a faint drawing on it that lights up when you wade in ----
  const under = shapes(), BED = .03; // on the water: under it (the bed is at -.45) nothing shows
  const line = (x0, z0, x1, z1, wide, colour, y = BED) => {
    const dx = x1 - x0, dz = z1 - z0, long = Math.hypot(dx, dz);
    under.box((x0 + x1) / 2, y, (z0 + z1) / 2, long, .05, wide, colour, 3, { turn: Math.atan2(-dz, dx), skip: [3] });
  };
  const square = (x, z, half, colour) => {
    line(x - half, z - half, x + half, z - half, .22, colour);
    line(x - half, z + half, x + half, z + half, .22, colour);
    line(x - half, z - half, x - half, z + half, .22, colour);
    line(x + half, z - half, x + half, z + half, .22, colour);
  };
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) square(-371 + i * 6, 392 + j * 6, 2.1, j ? '#A9825A' : '#D9B483');
  // the old window, ten years of dust on it
  square(-352, 420, 6, '#E7C9A0');
  line(-358, 424.8, -346, 424.8, 1.6, '#C79A64');
  for (let i = 0; i < 3; i++) square(-356.6 + i * 1.9, 424.8, .55, '#FFF1D6');
  line(-356, 417, -352, 421, .3, '#FFF1D6');
  line(-352, 421, -348, 417, .3, '#FFF1D6');
  // a very wide necktie: the knot, the blade that spreads, the point, with stripes
  const tie = (x, z, w, long, colour) => under.box(x, BED + .01, z, w, .06, long, colour, 4, { skip: [3] });
  tie(-336, 392, 1.5, 1.3, '#FF8266');
  for (let i = 0; i < 9; i++) tie(-336, 393.3 + i * 1.1, 1.1 + i * .48, 1.1, i % 2 ? '#C9A2FF' : '#FF5FA8');
  for (let i = 0; i < 4; i++) tie(-336, 403.2 + i * .7, 5.2 - i * 1.35, .7, '#FF5FA8');
  // 2009, read from the shore: its top is away from you
  const cell = .62;
  [...'2009'].forEach((digit, k) => DOTS[digit].split(' ').forEach((row, r) => [...row].forEach((on, c) => {
    if (on === '1') under.box(-344.5 - (k * 4 + c) * cell, BED + .02, 385.5 - r * cell, cell * .86, .07, cell * .86, '#FFE6B0', 4, { skip: [3] });
  })));
  const ghost = bake(stage, 'cache 2009', { g: under.geo }, [['g', 0, 0, 0]], { rim: [1, .85, .6, .2], self: .12 });
  meshes.push(ghost);
  meshes.push(deepWater(stage, kit));
  // the sparks of the old year that come up round your feet as you wade
  const BUBBLES = 28, warm = [...lin('#FFD9A0').map(v => v * 2.2)], cool = [...lin(MINT).map(v => v * 2)];
  const bubbles = kit.lights('cache sparks', Array.from({ length: BUBBLES }, () => [0, -9, 0, 0, 0, 0, 0, 0]));
  bubbles.count(0);
  meshes.push(bubbles.mesh);
  const drift = Array.from({ length: BUBBLES }, (_, i) => ({ t: i / BUBBLES, dx: 0, dz: 0 }));
  yield;

  // ---- the pieces from prop_cache ----
  let plant = null, old = null, stones = null;
  pieces(stage.scene, 'prop_cache').then(parts => {
    if (gone) return;
    const list = [];
    it.VERSIONS.forEach(([x, z], i) => list.push([1, x, Y(x, z), z, Math.PI + (i ? .12 : -.12), 1.1]));
    it.FLOPPIES.forEach(([x, z], i) => list.push([3, x, Y(x, z), z, 2.6 + i * 1.9, 1.7, i * .12]));
    // the books of the trail float a step to the side of where you stand, over your name (slice check, DRESS 2)
    const before = [[it.PLANT.x, it.PLANT.z], ...it.BOOKS];
    const aside = ([x, z], i) => { // 2.2 m to the side of the way from the find before it
      const [a, c] = before[i], d = Math.hypot(x - a, z - c) || 1;
      return [x - (z - c) / d * 2.2, z + (x - a) / d * 2.2];
    };
    it.BOOKS.forEach((p, i) => { const [x, z] = aside(p, i); list.push([4, x, Y(x, z) + 1.3, z, 3.6 + i, 1.6, .22]); });
    { const [x, z] = aside(it.THIN, it.BOOKS.length); list.push([5, x, Y(x, z) + 1.3, z, 2.4, 1.7, .22]); }
    { const x = it.PLANT.x - 1.6, z = it.PLANT.z - 1.9; list.push([4, x, Y(x, z) + .7, z, 2.6, 1.6, .5]); } // the first of the five leans by the plant
    it.MODELS.forEach(([x, z]) => list.push([2, x, Y(x - .9, z) + 1.35, z, Math.PI - .4, 1.05]));
    list.push([7, it.DIAL.x, AY - .05, dialZ, Math.PI, 1.25]);
    meshes.push(bake(stage, 'cache props', parts, list, LOOK));
    plant = movers(stage, 'cache plant', parts, [[6, it.PLANT.x, Y(it.PLANT.x, it.PLANT.z) + .05, it.PLANT.z, -.7, 1.2]], LOOK);
    old = bake(stage, 'cache old one', parts, [[2, it.OLD.x - .9, Y(it.OLD.x, it.OLD.z) + .05, it.OLD.z - 2.6, Math.PI / 2 + .2, 1.5]], { rim: [1, .85, .55, .5], self: .3 });
    stones = bake(stage, 'cache stones', parts, it.STONES.map(([x, z], i) => [8, x, it.STONE_TOP - .15 * 1.75, z, i * 2.4, 1.75]), LOOK);
    stones.setEnabled(false);
    meshes.push(plant.mesh, old, stones);
  }).catch(e => console.warn('cache.js: prop_cache did not come', e));
  // the ring of light round the plant once it is a pad
  const padY = Y(it.PLANT.x, it.PLANT.z) + .2;
  const pad = kit.lights('cache pad', Array.from({ length: 14 }, (_, i) => {
    const a = i / 14 * Math.PI * 2;
    return [it.PLANT.x + Math.cos(a) * 1.8, padY, it.PLANT.z + Math.sin(a) * 1.8, .13, ...lin('#5CF2A5').map(v => v * 2.2), .5];
  }));
  pad.mesh.setEnabled(false);
  meshes.push(pad.mesh);
  // a light over each of the three quests, seen from the board; small once that one is done
  const QUESTS = [['books', it.PLANT, '#5CF2A5'], ['dial', it.DIAL, '#FFD166'], ['old', it.OLD, '#FF9EC4']]
    .map(([id, p, colour]) => ({ id, x: p.x, z: p.z, y: Y(p.x, p.z), col: lin(colour).map(v => v * 3) }));
  const UP = [[13, .75, 1], [10.4, .22, .7], [8.6, .17, .6], [7, .13, .5], [5.6, .1, .4]];
  const beacons = kit.lights('cache beacons', QUESTS.flatMap(q => UP.map(([up, r, halo]) => [q.x, q.y + up, q.z, r, ...q.col, halo])));
  meshes.push(beacons.mesh);
  let shone = '';
  yield;

  // ---- the words ----
  const list = [
    { x: it.BOARD.x, y: BY + 3.1, z: it.BOARD.z, face: 0, w: 3.8, h: 1.3, paint: plate(INK, MINT, [[WORDS.name, .42, PALE, .36], [WORDS.under, .17, MINT, .76]]) },
    { x: it.DEEP.x, y: DY + 2, z: it.DEEP.z, face: 0, w: 3.4, h: 1.15, paint: plate(INK, '#7FD6FF', [[WORDS.deep[0], .3, '#7FD6FF', .25], [WORDS.deep[1], .17, PALE, .57], [WORDS.deep[2], .17, '#FFD9A0', .81]]) },
    ...it.LABELS.flatMap(l => [1, -1].map(back => ({ x: l.x - l.side * .05 + l.side * back * .045, y: Y(l.x, l.z) + 2.45, z: l.z,
      face: l.side * back > 0 ? -Math.PI / 2 : Math.PI / 2, w: 2.1, h: .5, paint: plate(INK, null, [[WORDS.ages[l.age], .5, AGE[l.age][1]]]) }))),
    { x: it.DIAL.x, y: AY + 3.62, z: dialZ - .2, face: 0, w: 1.5, h: .55, paint: plate(INK, MINT, [[WORDS.you, .62, PALE]]) },
    { x: it.DIAL.x, y: AY + .42, z: dialZ - .24, face: 0, w: 1.3, h: .46, paint: plate(INK, '#FF9F4A', [[WORDS.fish, .66, '#FFD166']]) },
  ];
  const board = signs(stage, kit, 'cache words', list);
  words.push(board);
  yield;

  let time = 0, glow = 0, squash = 0, checked = 0, carried = false, stoned = false, pulse = 0;
  return {
    update(you, dt = 1 / 60) {
      if (!you) return;
      time += dt;
      // the lake answers as you go in
      const wading = you.depth > .35 && Math.hypot(you.x - it.LAKE.x, you.z - it.LAKE.z) < it.LAKE.r;
      glow += ((wading ? 1 : 0) - glow) * Math.min(1, dt * (wading ? 14 : 2));
      pulse = Math.max(0, pulse - dt * 1.2);
      state(ghost).self = .12 + glow * (1.1 + .25 * Math.sin(time * 3)) + pulse;
      if (glow > .02) {
        drift.forEach((p, i) => {
          p.t += dt * (.45 + (i % 5) * .08);
          if (p.t >= 1) p.t -= 1;
          if (p.t < dt || (!p.dx && !p.dz)) { const a = (i * 2.4 + time) % (Math.PI * 2), r = .8 + (i * 37 % 29) / 29 * 5; p.dx = you.x + Math.cos(a) * r; p.dz = you.z + Math.sin(a) * r; }
          const size = (.05 + (i % 3) * .025) * glow * (1 - p.t * p.t);
          bubbles.set(i, p.dx, -.4 + p.t * 2.3, p.dz, size, ...(i % 3 ? warm : cool), .5);
        });
        bubbles.count(BUBBLES);
      } else if (glow > 0) { glow = 0; bubbles.count(0); }
      // what a finished quest leaves
      const gifts = you.gifts ?? {};
      // (a beacon is for far off: small when you are near it, or its quest is done)
      const small = QUESTS.map(q => (gifts[q.id] || Math.hypot(you.x - q.x, you.z - q.z) < 24 ? 1 : 0));
      if (small.join('') !== shone) {
        shone = small.join('');
        QUESTS.forEach((q, k) => UP.forEach(([up, r, halo], i) => beacons.set(k * UP.length + i, q.x, q.y + (small[k] ? up * .55 : up), q.z, small[k] ? (i ? 0 : .16) : r, ...q.col, halo)));
      }
      if (plant) {
        squash = Math.max(0, squash - dt * 2);
        const size = gifts.books === 'thin' ? 2.1 : gifts.books ? 1.6 : 1.2;
        plant.set(0, { scale: size, sy: 1 - .45 * squash * Math.abs(Math.cos(squash * 9)) });
        plant.flush();
        pad.mesh.setEnabled(Boolean(gifts.books));
      }
      if (old && (checked -= dt) < 0) { // while you carry it, it is in front of you (acts/carry.js), not here
        checked = .4;
        carried = Boolean(stage.scene.getMeshByName('carried thing'));
        old.setEnabled(!carried && !gifts.old);
      }
      if (stones && Boolean(gifts.old) !== stoned) {
        stoned = Boolean(gifts.old);
        stones.setEnabled(stoned);
        openUp('cacheStep', !stoned);
      }
    },
    set() {},
    handle(e) {
      if (e.type === 'deep' && e.now === 'in') { pulse = .9; soundNow()?.play('deepWater'); }
      if (e.type === 'bounce' && e.id === 'books') squash = 1;
    },
    dispose() {
      gone = true;
      for (const one of words) one.dispose();
      pictures.material.dispose();
      atlas.texture.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
