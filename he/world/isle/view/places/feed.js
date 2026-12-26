// feed: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The Mega Socks' ground: cupcake kiosks, single socks in cages, samples, loudspeakers that sing, price tags that swing
// over the way in, a screen that never stops scrolling, lanes that carry you, pads that throw you up, and, beside the
// road from the bench, the loudspeaker of the quest TIRZA'S RING. The sellers' bodies are CAST's.
import { sign as canvas, write } from '../../../view/text.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/feed.js';
import { bake, movers, pieces, pixels, plate, shapes, signs } from '../toys.js';

const TAU = Math.PI * 2;
const LOOK = { rim: [1, .55, .85, .35], self: .14 };
const PINK = '#FFB4E1', HOT = '#F0459F', CUFF = '#FFF6FB', PLUM = '#5C1C48', DEEP = '#2A0C24';
const HOTLIGHT = [2.6, .55, 1.5], CUFFLIGHT = [2.1, 1.85, 2];
// all the words here are one table, for the Hebrew version
export const WORDS = {
  screen: 'THE FEED',
  cards: [['YOU MIGHT LIKE', 'SOCKS'], ['SOMEBODY YOU KNOW', 'BOUGHT SOCKS'], ['4,000,000 PEOPLE', 'LIKE THIS SOCK'], ['DON’T STOP NOW', 'ONE MORE!'],
    ['WE KNOW', 'YOUR FEET'], ['YOU HAVE BEEN HERE', '3 HOURS'], ['ARE YOU STILL', 'SCROLLING?'], ['THIS SOCK', 'MISSES YOU'], ['NEW!', 'THE SAME SOCK']],
  tags: ['-50%', '2+1', '-90%', '9.99', 'FREE!', '1+1', '-70%', '0.99', '99%'],
  arch: ['HIII!! MEGA SOCKS', 'YOU LIKE SOCKS, RIGHT?'],
  leaving: ['LEAVING SO SOON?', 'THERE IS NO END TO IT'],
};
Object.assign(WORDS, {"screen":"הפיד","cards":[["אולי תאהב","גרביים"],["מישהו שאתה מכיר","קנה גרביים"],["4,000,000 איש","אוהבים את הגרב הזה"],["לא לעצור עכשיו","עוד אחד!"],["אנחנו מכירים","את כפות הרגליים שלך"],["אתה פה כבר","3 שעות"],["אתה עדיין","גולל?"],["הגרב הזה","מתגעגע אליך"],["חדש!","אותו גרב"]],"tags":["-50%","2+1","-90%","9.99","חינם!","1+1","-70%","0.99","99%"],"arch":["היייי!! מגה גרב","אתה אוהב גרביים, נכון?"],"leaving":["כבר הולכים?","אין לזה סוף"]});

// a sock, seen from the side, `s` px high, its leg's top at (x, y)
function sock(g, x, y, s, base, toe) {
  g.fillStyle = base;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + s * .42, y);
  g.lineTo(x + s * .42, y + s * .52);
  g.quadraticCurveTo(x + s * .44, y + s * .68, x + s * .64, y + s * .68);
  g.lineTo(x + s * .78, y + s * .68);
  g.arc(x + s * .78, y + s * .84, s * .16, -Math.PI / 2, Math.PI / 2);
  g.lineTo(x + s * .26, y + s);
  g.quadraticCurveTo(x, y + s, x, y + s * .72);
  g.closePath();
  g.fill();
  g.fillStyle = toe;
  for (const at of [.1, .26]) g.fillRect(x, y + s * at, s * .42, s * .08);
}

const CARD = 150, WIDE = 320, HIGH = 460;
function drawFeed(g, time) {
  g.fillStyle = DEEP;
  g.fillRect(0, 0, WIDE, HIGH);
  const all = WORDS.cards.length * CARD, offset = (time * 52) % all;
  for (let i = 0; i < WORDS.cards.length; i++) {
    const y = ((i * CARD - offset) % all + all) % all - CARD + 74;
    if (y > HIGH) continue;
    const [small, big] = WORDS.cards[i];
    g.fillStyle = CUFF;
    g.beginPath();
    g.roundRect(14, y + 8, WIDE - 28, CARD - 14, 16);
    g.fill();
    sock(g, 30, y + 26, 92, i % 3 === 0 ? HOT : i % 3 === 1 ? '#7FD4FF' : PLUM, i % 3 === 1 ? PLUM : PINK);
    write(g, small, 214, y + 50, { size: 17, weight: 700, colour: PLUM, align: 'center', most: 164 });
    write(g, big, 214, y + 88, { size: 28, weight: 700, colour: '#D11E6E', align: 'center', most: 168 });
    write(g, `♥ ${((i * 37 + 11) % 90 + 2) / 10}M`, 214, y + 122, { size: 19, weight: 600, colour: HOT, align: 'center' });
  }
  g.fillStyle = HOT;
  g.fillRect(0, 0, WIDE, 68);
  write(g, WORDS.screen, WIDE / 2, 47, { size: 38, weight: 700, colour: CUFF, align: 'center', most: WIDE - 40 });
}

export function* build({ stage, kit }) {
  const Y = heightAt, meshes = [];
  let gone = false, time = 0, chevrons = null, tags = null, drawnAt = -1, quiet = false;
  const along = lane => {
    const dx = lane.b[0] - lane.a[0], dz = lane.b[1] - lane.a[1], long = Math.hypot(dx, dz), fx = dx / long, fz = dz / long;
    return { long, fx, fz, at: (s, side = 0) => [lane.a[0] + fx * s - fz * side, lane.a[1] + fz * s + fx * side] };
  };
  const lanes = it.LANES.map(along);

  // ---- what is built of glass: the lanes' beds, the screen's frame, the wires for the price tags ----
  const b = kit.build();
  const up = [0, 1, 0];
  for (const lane of lanes) {
    const n = Math.ceil(lane.long / 4);
    for (let i = 0; i < n; i++) {
      const s0 = lane.long * i / n, s1 = lane.long * (i + 1) / n;
      const strip = (from, to, lift, colour, glow, power) => {
        const p = (s, side) => { const [x, z] = lane.at(s, side); return [x, Y(x, z) + lift, z]; };
        b.paint(colour, PINK, { glow, power }).quad(p(s0, from), p(s0, to), p(s1, to), p(s1, from), { rim: false, n: up });
      };
      strip(-it.WIDTH / 2, it.WIDTH / 2, .035, DEEP, .3, 0);
      for (const side of [-1, 1]) strip(side * it.WIDTH / 2 - .09, side * it.WIDTH / 2 + .09, .05, side < 0 ? CUFF : PINK, 1.1, .8);
    }
    yield;
  }
  {
    const { x, z, w, h, up: foot, turn } = it.SCREEN, y = Y(x, z);
    b.at(x, y, z, turn);
    for (const k of [-1, 1]) {
      b.paint(PLUM, PINK, { glow: .2, power: 1.2 }).box(k * (w / 2 + .12), (foot + h) / 2, -.16, .28, foot + h + .3, .28);
      b.paint(HOT, CUFF, { glow: .4 }).box(k * (w / 2 + .12), .12, -.16, .7, .24, .7);
    }
    b.paint(PLUM, PINK, { glow: .2, power: 1.2 }).box(0, foot + h / 2, -.14, w + .3, h + .3, .2, { bevel: .08 });
    b.paint(CUFF, PINK, { glow: .8 }).box(0, foot + h + .24, -.14, w + .5, .16, .3).box(0, foot - .22, -.14, w + .5, .14, .3);
    b.here();
  }
  for (const x of it.STREET) { // a wire over the way in, from post to post
    for (const z of [20, 40]) {
      const y = Y(x, z);
      b.paint(CUFF, PINK, { glow: .25 }).box(x, y + 2.65, z, .12, 5.3, .12, { bevel: .03 });
      b.paint(HOT, CUFF, { glow: .7 }).box(x, y + 5.38, z, .28, .2, .28);
    }
    b.paint(PLUM, PINK, { glow: .5 }).tube(Array.from({ length: 11 }, (_, j) => { const u = j / 10; return [x, Y(x, 20 + 20 * u) + 5.24 - .22 * 4 * u * (1 - u), 20 + 20 * u]; }), .025, 4);
  }
  meshes.push(b.done('feed things', { cast: false }));
  yield;

  // ---- paint on the ground: rounds under everything, and great targets (the gang's own pattern is turf's: LAND) ----
  const g = kit.build(), flat = (x, z, lift = .045) => [x, Y(x, z) + lift, z];
  const round = (x, z, r0, r1, colour, glow = .6, seg = Math.max(14, Math.round(r1 * 7))) => {
    g.paint(colour, colour, { glow, power: 0 });
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU, c = (i + 1) / seg * TAU;
      const p = (r, t) => flat(x + Math.cos(t) * r, z + Math.sin(t) * r);
      g.quad(p(r1, a), p(r1, c), p(r0, c), p(r0, a), { rim: false, n: up });
    }
  };
  for (const k of it.KIOSKS) { round(k.x, k.z, 1.75, 2.15, HOT, .55); round(k.x, k.z, 2.6, 2.75, CUFF, .6); round(k.x, k.z, 3.2, 3.75, '#C73A84', .35); }
  for (const c of it.CAGES) { round(c.x, c.z, 1.45, 1.65, CUFF, .5); round(c.x, c.z, 2, 2.45, HOT, .4); }
  for (const o of it.STANDS) round(o.x, o.z, 1.15, 1.4, PINK, .45);
  for (const [x, z, r] of it.TARGETS) {
    for (let k = 0, a = r; a > 1.2; k++, a -= 1.7) round(x, z, a - .75, a, [HOT, CUFF, '#C73A84', '#8FF5E1'][k % 4], k % 2 ? .45 : .35);
    round(x, z, 0, .55, CUFF, .7);
  }
  for (const p of it.PADS_UP) { round(p.x, p.z, 1.9, 2.2, CUFF, .7); round(p.x, p.z, 2.8, 2.95, HOT, .55); }
  meshes.push(g.done('feed ground', { cast: false }));
  yield;

  // ---- the arch over the way in, and the balloons' strings ----
  const a = kit.build(), A = it.ARCH, ay = Y(A.x, A.z);
  for (const k of [-1, 1]) {
    const z = A.z + k * A.half;
    for (let i = 0; i < 10; i++) a.paint(i % 2 ? CUFF : HOT, PINK, { glow: i % 2 ? .5 : .75 }).box(A.x, Y(A.x, z) + (i + .5) * A.high / 10, z, .5, A.high / 10, .5, { bevel: .08 });
    a.paint(PLUM, PINK, { glow: .3 }).box(A.x, Y(A.x, z) + .14, z, 1.1, .28, 1.1, { bevel: .06 });
    a.paint(HOT, CUFF, { glow: .9 }).box(A.x, Y(A.x, z) + A.high + .45, z, .9, .9, .9, { bevel: .28 });
  }
  a.paint(PLUM, PINK, { glow: .15, power: 1.4 }).box(A.x, ay + A.high - .9, A.z, .24, 2.5, A.half * 2 - .5, { bevel: .06 });
  a.paint(CUFF, PINK, { glow: .9 }).box(A.x, ay + A.high + .42, A.z, .34, .14, A.half * 2 - .5).box(A.x, ay + A.high - 2.22, A.z, .34, .14, A.half * 2 - .5);
  for (const o of it.BALLOONS) {
    const y = Y(o.x, o.z), mid = y + o.from + (o.up - o.from) * .5;
    a.paint(CUFF, CUFF, { glow: .45 }).tube([[o.x, y + o.from, o.z], [o.x + .12, mid, o.z - .08], [o.x, y + o.up - o.r * .7, o.z]], .018, 3);
  }
  meshes.push(a.done('feed arch', { cast: false }));
  yield;

  // ---- the balloons ----
  const kinds = [[HOT, CUFF], [CUFF, '#8FF5E1'], [PINK, PLUM], ['#8FF5E1', HOT]];
  const made = Object.fromEntries(kinds.map((c, i) => [`b${i}`, shapes().ball(0, 0, 0, 1, c, 2, { lat: 7, lon: 10 }).box(0, -1.2, 0, .18, .2, .18, c[0], 2).geo]));
  const balloons = movers(stage, 'feed balloons', made, it.BALLOONS.map((o, i) => [`b${i % 4}`, o.x, Y(o.x, o.z) + o.up, o.z, i, o.r, 0]), { rim: LOOK.rim, self: .3 });
  meshes.push(balloons.mesh);
  yield;

  // ---- the words on the kiosks and the cages ----
  const list = [];
  const label = (o, lx, ly, lz, w, h, word) => {
    const c = Math.cos(o.turn), s = Math.sin(o.turn);
    list.push({ x: o.x + lx * c + lz * s, y: Y(o.x, o.z) + ly, z: o.z - lx * s + lz * c, face: o.turn + Math.PI, w, h, paint: plate(CUFF, HOT, [[word, .7, '#D11E6E']]) });
  };
  for (const k of it.KIOSKS) label(k, 0, .72, 1.415, .84, .26, k.word);
  for (const c of it.CAGES) label(c, 0, 1.86, 1.15, .76, .24, c.word);
  for (const [face, lines, side] of [[Math.PI / 2, WORDS.arch, -1], [-Math.PI / 2, WORDS.leaving, 1]]) { // over the way in, and back
    list.push({ x: it.ARCH.x + side * .14, y: Y(it.ARCH.x, it.ARCH.z) + it.ARCH.high - .9, z: it.ARCH.z, face, w: it.ARCH.half * 2 - 1.2, h: 2.3,
      paint: plate(HOT, CUFF, [[lines[0], .42, CUFF, .34], [lines[1], .3, CUFF, .74]]) });
  }
  const words = signs(stage, kit, 'feed words', list, { level: 1 });
  yield;

  // ---- the screen that never stops ----
  const sheet = canvas(stage, WIDE, HIGH);
  sheet.draw(g => drawFeed(g, 0));
  {
    const { x, z, w, h, up: foot, turn } = it.SCREEN, y = Y(x, z) + foot;
    const c = Math.cos(turn), s = Math.sin(turn), p = (lx, ly) => [x + lx * c, y + ly, z - lx * s];
    const face = [s, 0, c];
    meshes.push(kit.picture('feed screen', [{ p: [p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h)], n: face }], sheet.texture, { glass: false, level: 1.05 }));
  }
  yield;

  // ---- small lights: rings from the loudspeakers, rings round the pads, bulbs round the screen ----
  const all = [], lamp = (x, y, z, r, colour, halo = .9) => all.push([x, y, z, r, ...colour, halo]) - 1;
  const horns = [...it.SPEAKERS.map(s => ({ x: s.x, z: s.z })), { x: it.SONG.x, z: it.SONG.z, song: true }];
  const songs = horns.map((o, k) => ({ ...o, k, y: Y(o.x, o.z) + 2.8, dots: Array.from({ length: 8 }, () => lamp(o.x, 0, o.z, 0, o.song ? CUFFLIGHT : HOTLIGHT)) }));
  const rings = it.PADS_UP.map(o => ({ ...o, y: Y(o.x, o.z) + .34, dots: Array.from({ length: 10 }, (_, j) => lamp(o.x + Math.cos(j / 10 * TAU) * 1.5, Y(o.x, o.z) + .34, o.z + Math.sin(j / 10 * TAU) * 1.5, .09, HOTLIGHT)) }));
  const bulbs = [];
  {
    const { x, z, w, h, up: foot, turn } = it.SCREEN, y = Y(x, z) + foot, c = Math.cos(turn), s = Math.sin(turn);
    const rim = [];
    for (let i = 0; i <= 6; i++) rim.push([-w / 2 - .12 + (w + .24) * i / 6, h + .12], [-w / 2 - .12 + (w + .24) * i / 6, -.12]);
    for (let j = 1; j < 8; j++) rim.push([-w / 2 - .12, h * j / 8], [w / 2 + .12, h * j / 8]);
    for (const [lx, ly] of rim) bulbs.push({ at: lamp(x + lx * c + .05 * s, y + ly, z - lx * s + .05 * c, .1, CUFFLIGHT, .7), turn: Math.atan2(ly - h / 2, lx) });
  }
  const lamps = kit.lights('feed lamps', all);
  meshes.push(lamps.mesh);
  const set = (i, r, x = all[i][0], y = all[i][1], z = all[i][2], colour = null) => lamps.set(i, x, y, z, r, ...(colour ?? all[i].slice(4, 7)), all[i][7]);
  yield;

  // ---- the chevrons that run along the lanes ----
  const arrow = shapes()
    .box(-.38, 0, -.06, .98, .03, .2, CUFF, 3, { turn: -.66, skip: [3] })
    .box(.38, 0, -.06, .98, .03, .2, CUFF, 3, { turn: .66, skip: [3] }).geo;
  const marks = lanes.flatMap((lane, n) => Array.from({ length: Math.floor(lane.long / 3) }, (_, i) => ({ n, i })));
  chevrons = movers(stage, 'feed chevrons', { arrow }, marks.map(() => ['arrow', 0, -50, 0]), { self: .45 });
  meshes.push(chevrons.mesh);
  yield;

  // ---- the pieces of the prop file, when it has come ----
  pieces(stage.scene, 'prop_feed').then(parts => {
    if (gone) return;
    const put = [];
    const piece = (part, x, z, turn = 0, up = 0, scale = 1) => put.push([part, x, Y(x, z) + up, z, turn, scale]);
    for (const k of it.KIOSKS) piece(1, k.x, k.z, k.turn);
    for (const c of it.CAGES) piece(3, c.x, c.z, c.turn);
    for (const s of it.STANDS) piece(7, s.x, s.z, s.x * .7);
    for (const s of it.SPEAKERS) piece(4, s.x, s.z, s.turn);
    piece(4, it.SONG.x, it.SONG.z, .4, 0, 1.15);
    for (const s of it.SOCKPOLES) piece(5, s.x, s.z, s.turn);
    for (const p of it.PADS_UP) piece(6, p.x, p.z);
    for (const [a, z] of it.BUNTING) {
      const dx = z[0] - a[0], dz = z[1] - a[1], long = Math.hypot(dx, dz), n = Math.max(1, Math.round(long / 4));
      for (let k = 0; k < n; k++) {
        const x = a[0] + dx * k / n, w = a[1] + dz * k / n;
        piece(8, x, w, Math.atan2(-dz, dx), 0, long / n / 4);
      }
    }
    meshes.push(bake(stage, 'feed pieces', parts, put, LOOK));

    // the price tags on the wires, their words in blocks of light on both faces
    const named = {}, hung = [];
    let n = 0;
    for (const x of it.STREET) {
      for (const z of [24, 30, 36]) {
        const word = WORDS.tags[n % WORDS.tags.length], key = `tag${n % WORDS.tags.length}`;
        if (!named[key]) {
          const one = shapes();
          one.add(parts[2]);
          pixels(one, word.replace('!', ''), 0, -1.38, .068, word.length > 4 ? .038 : .048, '#5C1C48', 1);
          named[key] = one.geo;
        }
        const u = (z - 20) / 20;
        hung.push({ x, y: Y(x, z) + 5.24 - .22 * 4 * u * (1 - u), z, phase: n * 2.1 });
        n++;
      }
    }
    tags = movers(stage, 'feed tags', named, hung.map((t, k) => [`tag${k % WORDS.tags.length}`, t.x, t.y, t.z, Math.PI / 2, 1, 0]), { rim: LOOK.rim, self: .25 });
    tags.hung = hung;
    meshes.push(tags.mesh);
  }).catch(e => console.error(`isle feed: prop_feed: ${e?.message ?? e}`));

  let rolled = 0; // m that the lanes have run
  return {
    update(you, dt) {
      time = you?.time ?? time + dt;
      // the lanes run, in step with the feet (move/toys.js carries at the same speed; twice as fast with EXPRESS)
      rolled += (dt || 0) * it.SPEED * (you?.gifts?.express ? 2 : 1);
      const back = you?.lane?.way < 0 ? you.lane.id : null; // after KEVIN a lane runs the way you walk on it
      marks.forEach((m, k) => {
        const lane = lanes[m.n], count = Math.floor(lane.long / 3), way = it.LANES[m.n].id === back ? -1 : 1;
        const s = (((m.i * 3 + way * rolled) % (count * 3)) + count * 3) % (count * 3);
        const [x, z] = lane.at(s + .5);
        chevrons.set(k, { x, y: Y(x, z) + .07, z, turn: Math.atan2(way * lane.fx, way * lane.fz) });
      });
      chevrons.flush();
      it.BALLOONS.forEach((o, i) => balloons.set(i, { x: o.x + Math.sin(time * .8 + i * 2.1) * .07, y: Y(o.x, o.z) + o.up + Math.sin(time * 1.3 + i * 1.7) * .11, tilt: Math.sin(time * .9 + i) * .08 }));
      balloons.flush();
      if (tags) { // they swing in the wind, one after another
        tags.hung.forEach((t, k) => tags.set(k, { tilt: Math.sin(time * 1.7 + t.phase) * .2 + Math.sin(time * 4.1 + t.phase * 3) * .03 }));
        tags.flush();
      }
      // the screen: eight pictures a second, when you are near enough to read it
      if (you && Math.abs(time - drawnAt) > .12 && Math.hypot(you.x - it.SCREEN.x, you.z - it.SCREEN.z) < 90) {
        drawnAt = time;
        sheet.draw(g => drawFeed(g, time));
      }
      quiet = you?.gifts?.song === true; // TIRZA'S RING done: that loudspeaker rests (game/beside.js, if it says)
      for (const o of songs) {
        o.dots.forEach((i, j) => {
          const u = (time * .8 + o.k * .31 + Math.floor(j / 4) * .5) % 1, side = j % 4, a = (side < 2 ? 0 : Math.PI) + (side % 2 ? .45 : -.45);
          const far = .5 + u * 2.3, turn = it.SPEAKERS[o.k]?.turn ?? .4;
          set(i, o.song && quiet ? 0 : .13 * (1 - u), o.x + Math.sin(turn + 1.26 + a) * far, o.y + Math.sin(a * 3) * .25 * u, o.z + Math.cos(turn + 1.26 + a) * far);
        });
      }
      for (const o of rings) { // a pad that has thrown you sends its ring up after you
        const k = Math.max(0, 1 - (time - (o.thrown ?? -9)) / .7), far = 1.5 + 2.2 * (1 - k) * (k > 0), lift = k > 0 ? (1 - k) * 4.5 : 0;
        o.dots.forEach((i, j) => set(i, .07 + .09 * Math.max(0, Math.sin(time * 5 - j * .63)) + .2 * k,
          o.x + Math.cos(j / 10 * TAU + time) * far, o.y + lift, o.z + Math.sin(j / 10 * TAU + time) * far));
      }
      bulbs.forEach(o => set(o.at, .06 + .07 * Math.max(0, Math.sin(o.turn * 3 - time * 6))));
    },
    set() {},
    handle(e) { // a pad threw you (move/toys.js)
      if (e?.type === 'bounce') { const o = rings.find(r => r.id === e.id); if (o) o.thrown = time; }
    },
    dispose() {
      gone = true;
      for (const mesh of meshes) mesh?.dispose();
      words.dispose();
      sheet.texture.dispose();
    },
  };
}
