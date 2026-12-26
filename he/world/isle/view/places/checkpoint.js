// checkpoint: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The Wardens' ground: the floor of squares, the queue gates that open one, two, AND, counters with their clerks, the
// belts that run out of the request wall, a queue that ends at its own beginning, the vault, the desk with two stamps,
// and the eyes on their poles. The tower and the row of great gates are landmarks (view/marks.js).
import { gateOpen } from '../../../move/toys.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/checkpoint.js';
import { bake, camera, lookOfEye, movers, pieces, pixels, plate, shapes, signs, blocks } from '../toys.js';

const H = Math.PI / 2, TAU = Math.PI * 2;
const LOOK = { rim: [.55, .75, 1, .35], self: .14 };              // the Wardens' light, as their bodies have it
const WHITE = '#D6E0F8', EDGE = '#6FA0FF', DARK = '#1F2A5A', BLUE = '#1E6FFF', INK = '#1B2450';
// all the words here are one table, for the Hebrew version
export const WORDS = {
  serving: 'NOW SERVING', number: '603', take: 'TAKE A', aNumber: 'NUMBER', closed: 'CLOSED', lunch: 'FOR LUNCH',
  wait: 'WAIT HERE', forty: 'FORTY REQUESTS', yesno: 'YES · NO', yes: 'YES', no: 'NO', one: '1', two: '2', and: 'AND',
  director: 'DIRECTOR', room: '31', vault: 'VAULT', note: 'BY NOTE ONLY', ready: 'HAVE YOUR FORM READY',
  checkpoint: 'CHECKPOINT', tap: 'BETWEEN 8 AND 1', approved: 'APPROVED', queue: 'NUMBER 604', patience: 'PLEASE WAIT',
  oneAtATime: 'ONE AT A TIME', after: 'AFTER YOU', noYou: 'NO, YOU', what: '?',
};
Object.assign(WORDS, {"serving":"עכשיו בתור","number":"603","take":"קחו","aNumber":"מספר","closed":"סגור","lunch":"לצהריים","wait":"המתינו כאן","forty":"ארבעים בקשות","yesno":"כן · לא","yes":"כן","no":"לא","one":"1","two":"2","and":"וגם","director":"מנהל","room":"31","vault":"כספת","note":"רק עם פתק","ready":"נא להכין טופס","checkpoint":"מחסום","tap":"בין 8 ל־1","approved":"מאושר","queue":"מספר 604","patience":"נא להמתין","oneAtATime":"אחד בכל פעם","after":"אחריך","noYou":"לא, אחריך","what":"?"});

// two hundred people, one behind another, rows that go to and fro behind the two robots (south of the gate): [x, z, turn]
const QUEUE = [];
for (let row = 0; QUEUE.length < 200; row++) {
  for (let k = 0; k < 13 && QUEUE.length < 200; k++) {
    const along = row % 2 ? 12 - k : k, x = -269.6 + along * 1.03 + ((row * 7 + k * 3) % 5 - 2) * .05, z = 54.3 + row * 1.1 + ((k * 5 + row) % 3 - 1) * .08;
    const way = row === 0 ? Math.PI : row % 2 ? Math.PI / 2 : -Math.PI / 2; // they look along their row, the first at the gate
    QUEUE.push([x, z, way + ((k * 13 + row * 7) % 9 - 4) * .06]);
  }
}
// and once they are through: standing about on the other side, not knowing where to queue now
const THROUGH = QUEUE.map((_, i) => {
  const r = Math.sin(i * 91.7) * 43758.5453, q = r - Math.floor(r), t = Math.sin(i * 17.3) * 9733.1, v = t - Math.floor(t);
  return [-272 + q * 18, 33 + v * 13 - Math.abs(q - .5) * 3, q * TAU * 3];
});

const smooth = u => u * u * (3 - 2 * u);

export function* build({ stage, kit, cast }) {
  const Y = (x, z) => heightAt(x, z);
  const meshes = [], clerks = [], eyes = [];
  let gone = false, time = 0, arms = null, papers = null, press = null;

  // ---- what is built of glass: the ruled floor, walls, stands, poles, boards ----
  const b = kit.build();
  const white = () => b.paint(WHITE, EDGE, { glow: .16, power: 1.1 });
  const dark = () => b.paint(DARK, EDGE, { glow: .2, power: 1.2 });
  const light = (colour = BLUE, glow = 1) => b.paint(colour, '#CFE2FF', { glow, power: .8 });
  const line = (x, z, w, d) => b.box(x, Y(x, z) + .014, z, w, .014, d, { bevel: 0, foot: 1, skip: 'DNSEW' });
  // the exam's floor of squares: the balls roll down the middle of the rows
  b.paint('#86AEE8', '#86AEE8', { glow: .16, power: 0 });
  for (let x = -371; x <= -335; x += 6) line(x, 42, .08, 30);
  for (let z = 27; z <= 57; z += 6) line(-353, z, 36, .08);
  yield;
  { // the request wall: a flat lid, a blue line, a slot for each belt
    const { x, z, d } = it.WALL, y = Y(x, z);
    dark(); b.box(x, y + .2, z, .8, .4, d + .4);
    white(); b.box(x, y + 1.75, z, .55, 2.7, d, { foot: .75 });
    white(); b.box(x, y + 3.22, z, .95, .24, d + .6);
    light(); b.box(x - .29, y + 2.2, z, .03, .07, d - .2, { bevel: 0 });
    for (const belt of it.BELTS) {
      dark(); b.box(x - .29, y + 1.05, belt.z, .05, .46, 1.15, { bevel: 0 });
      light('#5C9BFF'); b.box(x - .31, y + 1.3, belt.z, .03, .05, 1.2, { bevel: 0 });
    }
    for (const wz of [42, 48]) { dark(); b.box(x - .29, y + 1.45, wz, .05, .7, .9, { bevel: 0 }); }
    // its back: the in-trays of the other side, one above another, and a line of light
    light(); b.box(x + .29, y + 2.2, z, .03, .07, d - .2, { bevel: 0 });
    for (let k = -4; k <= 4; k++) for (const h of [.72, 1.32]) {
      dark(); b.box(x + .29, y + h, z + k * 2.1, .05, .42, 1.5, { bevel: 0 });
      white(); b.box(x + .36, y + h - .24, z + k * 2.1, .16, .05, 1.62, { bevel: 0 });
    }
  }
  { // the press over one belt
    const { x, z } = it.PRESS, y = Y(x, z);
    dark(); for (const s of [-1, 1]) b.box(x, y + 1.2, z + s * .95, .14, 2.4, .14);
    white(); b.box(x, y + 2.47, z, .34, .2, 2.2);
    light(); b.box(x, y + 2.6, z, .12, .06, .12, { bevel: 0 });
  }
  for (const dx of [-2.4, 2.4]) { // the two stamps of the desk stand beside it
    const x = it.DESK.x + dx, z = it.DESK.z, y = Y(x, z);
    white(); b.box(x, y + .45, z, .7, .9, .7);
    dark(); b.box(x, y + .95, z, .82, .1, .82);
  }
  { // the door at the end of the hall
    const { x, z, turn } = it.DOOR31, y = Y(x, z);
    b.at(x, y, z, turn);
    white(); for (const s of [-1, 1]) b.box(s * .84, 1.35, 0, .24, 2.7, .42);
    white(); b.box(0, 2.82, 0, 1.96, .34, .46);
    dark(); b.box(0, 1.28, 0, 1.42, 2.56, .12);
    light(); b.box(0, 2.6, .08, 1.3, .05, .02, { bevel: 0 });
    light('#F4D58A'); b.box(.46, 1.2, .09, .1, .1, .05);
    for (const s of [-1, 1]) { // the end of the hall: a wall on each side of the door
      white(); b.box(s * 2.56, 1.25, 0, 3.2, 2.5, .26, { foot: .7 });
      white(); b.box(s * 2.56, 2.58, 0, 3.3, .18, .38);
      light(); b.box(s * 2.56, 2.2, .14, 2.9, .06, .02, { bevel: 0 });
      for (const k of [-.75, .75]) { dark(); b.box(s * 2.56 + k, 1.3, .14, .9, 1.1, .02, { bevel: 0 }); }
    }
    b.here();
  }
  { // Vera's vault: a round door with a wheel
    const { x, z } = it.VAULT, y = Y(x, z);
    b.at(x, y, z, 0);
    white(); b.box(0, 1.55, 0, 3.6, 3.1, 1.6, { bevel: .2, foot: .7 });
    dark(); b.box(0, 3.16, 0, 3.8, .18, 1.8);
    const circle = (r, at) => Array.from({ length: 25 }, (_, i) => [Math.cos(i / 24 * TAU) * r, 1.45 + Math.sin(i / 24 * TAU) * r, at]);
    dark(); b.tube(circle(1.18, .82), .13, 7);
    light('#5C9BFF', .7); b.tube(circle(1.02, .82), .035, 5);
    white(); b.tube(circle(.42, .98), .06, 6);
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; b.tube([[Math.cos(a) * -.55, 1.45 - Math.sin(a) * .55, .97], [Math.cos(a) * .55, 1.45 + Math.sin(a) * .55, .97]], .045, 5); }
    dark(); b.box(0, 1.45, .98, .22, .22, .16);
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; b.box(Math.cos(a) * 1.18, 1.45 + Math.sin(a) * 1.18, .92, .12, .12, .1); }
    white(); b.box(0, 3.55, .6, 2.4, .56, .14);
    b.here();
  }
  { // the big stamp's plinth
    const { x, z } = it.MONUMENT, y = Y(x, z);
    dark(); b.box(x, y + .06, z, 3.4, .12, 2.8);
    white(); b.box(x, y + .3, z, 3.2, .4, 2.6);
    light(); b.box(x, y + .5, z + 1.31, 3.2, .04, .02, { bevel: 0 });
  }
  yield;
  for (const p of it.POSTS.filter(one => one.kind === 'eye')) { // a pole for each eye, ringed in blue
    const y = Y(p.x, p.z);
    dark(); b.box(p.x, y + .07, p.z, .6, .14, .6);
    white(); b.box(p.x, y + 1.6, p.z, .2, 3.1, .2, { bevel: .03 });
    light(); b.box(p.x, y + 2.3, p.z, .28, .08, .28);
    dark(); b.box(p.x, y + 3.1, p.z, .34, .14, .34);
  }
  { // the free posts with a board: wait here, the plumber's hours, the queue's number
    const post = (x, z, face, w, y0 = 1.45, h = .44) => {
      const y = Y(x, z);
      dark(); b.box(x, y + y0 / 2, z, .1, y0, .1);
      b.box(x, y + .04, z, .4, .08, .4);
      b.at(x, y, z, face + Math.PI);
      white(); b.box(0, y0 + h / 2, -.03, w + .12, h + .12, .05);
      b.here();
    };
    post(-294, 38, 0, 1.2);
    post(it.TAP.x, it.TAP.z, -H, 1.4, 1.9, .5);
    post(-247.4, 65.6, Math.PI, 1.3, 1.5, .62);
  }
  meshes.push(b.done('checkpoint things', { cast: false }));
  yield;

  // ---- the words ----
  const list = [], sign = (x, y, z, face, w, h, lines, back = WHITE, frame = BLUE) => list.push({ x, y, z, face, w, h, paint: plate(back, frame, lines) });
  for (const c of it.COUNTERS) {
    const [x, z] = it.local(c.x, c.z, Math.PI, -.95, -.255), y = Y(c.x, c.z) + 1.94;
    const lines = c.words === 'serving' ? [[WORDS.serving, .25, INK, .25], [WORDS.number, .55, BLUE, .68]]
      : c.words === 'take' ? [[WORDS.take, .36, INK, .3], [WORDS.aNumber, .36, INK, .72]] : [[WORDS.closed, .36, BLUE, .3], [WORDS.lunch, .3, INK, .74]];
    sign(x, y, z, 0, .62, .27, lines, '#F2F5FF', null);
  }
  {
    const { x, z } = it.WALL, y = Y(x, z);
    sign(x - .295, y + 2.68, z, H, 6, .62, [[WORDS.forty, .66, '#FFFFFF']], DARK);
    for (const belt of it.BELTS) sign(x - .34, y + 1.66, belt.z, H, 1.1, .3, [[WORDS.yesno, .66, INK]]);
  }
  for (const g of it.GATES) { // the rhythm, over each gate, to the side you come from
    const face = g.along === 'x' ? (g.way > 0 ? H : -H) : (g.way > 0 ? 0 : Math.PI);
    sign(g.x - Math.sin(face) * .45, Y(g.x, g.z) + 2.68, g.z - Math.cos(face) * .45, face, 1.2, .3, [[[WORDS.one, WORDS.two, WORDS.and][g.n - 1], .8, '#FFFFFF']], BLUE, '#FFFFFF');
  }
  {
    const { x, z } = it.EAST_GATE, y = Y(x, z) + 2.68;
    sign(x + .45, y, z, -H, 2.4, .34, [[WORDS.checkpoint, .68, '#FFFFFF']], DARK);
    sign(x - .45, y, z, H, 2.4, .34, [[WORDS.ready, .5, '#FFFFFF']], DARK);
  }
  {
    const { x, z, turn } = it.DOOR31, y = Y(x, z);
    const [ax, az] = it.local(x, z, turn, 0, .24), [bx, bz] = it.local(x, z, turn, 0, .075);
    sign(ax, y + 2.82, az, H, 1.6, .24, [[WORDS.director, .72, INK]]);
    sign(bx, y + 1.62, bz, H, .5, .36, [[WORDS.room, .8, '#FFFFFF']], DARK, '#FFFFFF');
  }
  { const { x, z } = it.VAULT, y = Y(x, z); sign(x, y + 3.55, z + .68, Math.PI, 2.3, .48, [[WORDS.vault, .52, INK, .34], [WORDS.note, .28, BLUE, .76]]); }
  { const { x, z } = it.MONUMENT, y = Y(x, z); sign(x, y + .3, z + 1.32, Math.PI, 2.2, .32, [[WORDS.approved, .74, BLUE]]); }
  for (const [dx, word] of [[-2.4, WORDS.yes], [2.4, WORDS.no]]) {
    const x = it.DESK.x + dx;
    sign(x, Y(x, it.DESK.z) + .55, it.DESK.z + .36, Math.PI, .56, .34, [[word, .74, '#FFFFFF']], BLUE, '#FFFFFF');
  }
  const both = (x, z, up, face, w, h, lines) => { // a free board reads from both sides
    const fx = -Math.sin(face), fz = -Math.cos(face), y = Y(x, z) + up;
    sign(x + fx * .002, y, z + fz * .002, face, w, h, lines);
    sign(x - fx * .062, y, z - fz * .062, face + Math.PI, w, h, lines);
  };
  both(-294, 38, 1.67, 0, 1.2, .44, [[WORDS.wait, .5, INK]]);
  both(it.TAP.x, it.TAP.z, 2.15, -H, 1.4, .5, [[WORDS.tap, .36, INK]]);
  both(-247.4, 65.6, 1.81, Math.PI, 1.3, .62, [[WORDS.queue, .34, BLUE, .32], [WORDS.patience, .26, INK, .72]]);
  const words = signs(stage, kit, 'checkpoint words', list);
  yield;

  // ---- the eyes: a head on each pole, turning by quarters as cast/watch.js looks (tasks/wishes.md) ----
  for (const p of it.POSTS.filter(one => one.kind === 'eye')) {
    const mesh = bake(stage, 'checkpoint eye', { head: camera() }, [['head', 0, 0, 0]], LOOK);
    mesh.position.set(p.x, Y(p.x, p.z) + 3.42, p.z);
    eyes.push({ post: p, mesh });
  }
  // the press's head, which comes down on the belt
  {
    const head = shapes().box(0, 0, 0, .62, .2, .62, '#EEF2FF', 1).box(0, -.12, 0, .52, .05, .52, BLUE, 3).box(0, .22, 0, .2, .26, .2, '#27305C', 0)
      .box(0, .4, 0, .36, .1, .36, '#EEF2FF', 1).box(0, .85, 0, .07, .9, .07, '#98A6CC', 2);
    press = bake(stage, 'checkpoint press', { head: head.geo }, [['head', 0, 0, 0]], LOOK);
    press.position.set(it.PRESS.x, Y(it.PRESS.x, it.PRESS.z) + 1.45, it.PRESS.z);
  }
  // the requests on the belts: they come out of the wall and go to the end
  {
    const paper = shapes(), y = Y(it.PRESS.x, it.PRESS.z) + .87;
    it.BELTS.forEach((belt, n) => {
      for (let k = 0; k < 5; k++) paper.box(-320.35 - k * .8, y, belt.z + ((n * 7 + k * 5) % 9 - 4) * .03, .3, .012, .38, '#F6F8FF', 5, { turn: ((n * 3 + k * 7) % 11 - 5) * .06, skip: [3] });
    });
    papers = bake(stage, 'checkpoint requests', { paper: paper.geo }, [['paper', 0, 0, 0]], { self: .2 });
  }
  yield;

  // ---- the clerks: behind their counters, and at the other belts ----
  for (const [i, [x, z, heading]] of it.CLERKS.entries()) {
    const body = cast?.make?.('npc_warden', { at: [x, z], yaw: heading });
    if (!body) continue;
    body.clip?.('idle');
    clerks.push({ body, next: 1 + i * .7 });
  }
  yield;

  // ---- AFTER YOU: the narrow gate, the robots, the two hundred ----
  const A = it.AFTER, gz = A.gate.z, f = kit.build(), door = kit.build();
  for (const g of [A.gate, A.second]) {
    const y = Y(g.x, g.z);
    for (const k of [-1, 1]) {
      f.paint(WHITE, EDGE, { glow: .2 }).box(g.x + k * g.half, y + 1.2, g.z, .2, 2.4, .26, { bevel: .03 });
      f.paint(BLUE, '#CFE2FF', { glow: 1 }).box(g.x + k * g.half, y + 2.45, g.z, .24, .08, .3);
    }
    f.paint(DARK, EDGE, { glow: .2 }).box(g.x, y + 2.58, g.z, g.half * 2 + .24, .22, .2);
  }
  for (const [a, b] of A.fences) {
    const n = Math.ceil((b - a) / 1.4);
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; f.paint(WHITE, EDGE, { glow: .14 }).box(x, Y(x, gz) + .55, gz, .1, 1.1, .1, { bevel: .02 }); }
    for (const h of [.98, .58]) f.paint(BLUE, '#CFE2FF', { glow: .55 }).box((a + b) / 2, Y((a + b) / 2, gz) + h, gz, b - a, .07, .06);
  }
  meshes.push(f.done('queue gate', { cast: false }));
  { // the next door: a frame and a door, for when they are through
    const { x, z, turn } = A.door;
    door.at(x, Y(x, z), z, turn);
    door.paint(WHITE, EDGE, { glow: .16, power: 1.1 });
    for (const k of [-1, 1]) door.box(k * .8, 1.3, 0, .22, 2.6, .34);
    door.box(0, 2.72, 0, 1.9, .28, .38);
    door.paint(DARK, EDGE, { glow: .2 }).box(0, 1.29, 0, 1.36, 2.56, .1);
    door.paint('#F4D58A', '#FFF3C9', { glow: 1 }).box(-.46, 1.2, .08, .1, .1, .05);
    door.here();
  }
  const nextDoor = door.done('queue next door', { cast: false });
  meshes.push(nextDoor);
  const queueWords = signs(stage, kit, 'queue words', [{ x: A.gate.x, y: Y(A.gate.x, gz) + 2.92, z: gz + .02, face: Math.PI, w: 1.9, h: .34, paint: plate(WHITE, BLUE, [[WORDS.oneAtATime, .7, INK]]) },
    { x: A.gate.x, y: Y(A.gate.x, gz) + 2.92, z: gz - .02, face: 0, w: 1.9, h: .34, paint: plate(WHITE, BLUE, [[WORDS.oneAtATime, .7, INK]]) }], { level: 1 });
  yield;
  const lock = shapes().box(0, 0, 0, 1.24, .1, .08, '#C3CEEE', 1).box(0, -.02, .05, .2, .24, .08, '#F4D58A', 2).box(0, .14, .05, .12, .1, .03, '#C3CEEE', 1);
  const bubble = word => {
    const b2 = shapes(), wide = blocks(word) * .038;
    b2.box(0, 0, -.03, wide + .14, .3, .03, '#C3CEEE', 1).box(-.14, -.19, -.03, .09, .09, .03, '#C3CEEE', 1);
    pixels(b2, word, 0, 0, .0, .038, '#1B2450', 0, { both: false });
    return b2.geo;
  };
  const said = movers(stage, 'queue words said', { bar: lock.geo, after: bubble(WORDS.after), noyou: bubble(WORDS.noYou), what: bubble(WORDS.what) },
    [['bar', A.second.x, Y(A.second.x, gz) + .9, gz, 0], ['after', A.gate.x, -90, gz, 0, 1], ['noyou', A.gate.x, -90, gz, 0, 1], ['what', A.gate.x, -90, gz, 0, 1]], LOOK);
  meshes.push(said.mesh);
  const tints = ['#8FA6DC', '#5F7FD0', '#9A84D4', '#62B0A8'];
  const person = c => shapes().box(0, .56, 0, .42, .72, .28, c, 1).box(0, 1.1, 0, .32, .3, .28, '#B8C6EA', 1).box(-.07, 1.13, .145, .05, .06, .01, '#1B2450', 0)
    .box(.07, 1.13, .145, .05, .06, .01, '#1B2450', 0).box(-.1, .1, 0, .12, .2, .16, '#27305C', 0).box(.1, .1, 0, .12, .2, .16, '#27305C', 0)
    .box(.24, .66, .14, .02, .13, .1, '#FFFFFF', 5).geo;
  const crowd = movers(stage, 'queue people', Object.fromEntries(tints.map((c, i) => [`p${i}`, person(c)])),
    QUEUE.map(([x, z, turn], i) => [`p${(i * 7 + (i >> 3)) % 4}`, x, Y(x, z), z, turn, .9 + (i * 37 % 11) * .022]), { rim: [.55, .75, 1, .18], self: .03 });
  meshes.push(crowd.mesh);
  const stood = QUEUE.map(([x, z, turn]) => ({ x, z, turn, dx: 0, dz: 0 })); // where each stands, and how far pushed aside
  let through = null;
  function arrange(done) {
    through = done;
    nextDoor.setEnabled(done);
    stood.forEach((o, i) => { [o.x, o.z, o.turn] = (done ? THROUGH : QUEUE)[i]; o.dx = o.dz = 0; crowd.set(i, { x: o.x, y: Y(o.x, o.z), z: o.z, turn: o.turn }); });
    // the second gate's bar: across and locked, or swung up and open
    said.set(0, done ? { x: A.second.x - A.second.half, y: Y(A.second.x, gz) + 1.5, tilt: 1.5 } : { x: A.second.x, y: Y(A.second.x, gz) + .9, tilt: 0 });
    crowd.flush();
  }
  arrange(false);
  yield;

  // ---- small lights: lamps in the wall, and footprints that light in step ----
  const steps = it.COUNTERS.flatMap(c => [43.4, 41.2, 39].map((z, k) => ({ x: c.x, z, k })));
  const wallLamps = it.BELTS.map(b => [it.WALL.x - .34, Y(it.WALL.x, b.z) + 2.95, b.z, .07, .35, .6, 2, .8]);
  const vaultLamp = [it.VAULT.x + 1.5, Y(it.VAULT.x, it.VAULT.z) + 2.7, it.VAULT.z + .86, .08, 2, .25, .2, 1];
  const feet = steps.flatMap(s => [-.22, .22].map(dx => [s.x + dx, Y(s.x, s.z) + .08, s.z + .08, 0, .35, .65, 2, .5]));
  const lamps = kit.lights('checkpoint lamps', [...wallLamps, vaultLamp, ...feet]);
  const FIRST = wallLamps.length + 1;
  let beat = -1;
  meshes.push(lamps.mesh);
  yield;

  // ---- the pieces of the prop file, when it has come ----
  pieces(stage.scene, 'prop_checkpoint').then(parts => {
    if (gone) return;
    // a gate's arm, with STOP on both faces of its board
    const stop = shapes(); stop.add(parts[2]); pixels(stop, 'עצור', 1.15, -.02, .082, .031, '#10194A', 0);
    const put = [];
    const piece = (part, x, z, turn = 0, up = 0, scale = 1, tilt = 0) => put.push([part, x, Y(x, z) + up, z, turn, scale, tilt]);
    for (const g of it.GATES) piece(1, g.x, g.z, g.turn);
    { // the east gate over the way, its arm up
      const { x, z, turn } = it.EAST_GATE, [hx, hz] = it.local(x, z, turn, -1.05);
      piece(1, x, z, turn);
      put.push(['stop', hx, Y(x, z) + 1.05, hz, turn, 1, 1.45]);
    }
    for (const c of it.COUNTERS) piece(3, c.x, c.z, Math.PI);
    piece(3, it.DESK.x, it.DESK.z);
    for (const dx of [-2.4, 2.4]) piece(8, it.DESK.x + dx, it.DESK.z, 0, 1, .46);
    piece(8, it.MONUMENT.x, it.MONUMENT.z, 0, .5, 1.8);
    for (const belt of it.BELTS) piece(4, belt.x, belt.z, Math.PI); // its chevrons run out of the wall
    for (const [x, z] of it.PINS) piece(5, x, z);
    for (const [x0, z0, x1, z1] of it.ROPES) piece(6, x0, z0, Math.atan2(z0 - z1, x1 - x0));
    // footprints: where to stand
    for (const s of steps) piece(7, s.x, s.z, Math.PI);
    for (const g of it.GATES.filter(one => one.n === 1)) for (const back of [2.6, 4.8]) {
      const x = g.along === 'x' ? g.x - g.way * back : g.x, z = g.along === 'z' ? g.z - g.way * back : g.z;
      piece(7, x, z, g.along === 'x' ? -g.way * H : (g.way > 0 ? Math.PI : 0));
    }
    for (const p of it.POSTS.filter(one => one.kind === 'eye')) piece(7, p.x, p.z, p.yaw);
    for (const p of it.POSTS.filter(one => one.kind === 'clerk')) for (const [x, z] of p.path) piece(7, x, z);
    for (const [x, z, turn] of [[-325.2, 39, -H], [-299.4, -12, -H], [-301.6, -12, -H], [-303.8, -12, -H], [-346, 11.4, 0]]) piece(7, x, z, turn);
    meshes.push(bake(stage, 'checkpoint pieces', { ...parts, stop: stop.geo }, put, LOOK));

    // the arms that go up and down
    const hinged = it.GATES.map(g => {
      const [hx, hz] = it.local(g.x, g.z, g.turn, -1.05);
      return ['arm', hx, Y(g.x, g.z) + 1.05, hz, g.turn, 1, 0];
    });
    arms = movers(stage, 'checkpoint arms', { arm: stop.geo }, hinged, LOOK);
    meshes.push(arms.mesh);
  }).catch(e => console.error(`isle checkpoint: prop_checkpoint: ${e?.message ?? e}`));

  return {
    update(you, dt) {
      time = you?.time ?? time + dt;
      const free = you?.gifts?.queue === true; // Vera's gift: the gates stand open for you (move/toys.js)
      arms && it.TOYS.forEach((toy, i) => arms.set(i, { tilt: 1.38 * smooth(free ? 1 : gateOpen(toy, time)) }));
      arms?.flush();
      if (press) { // a stamp a second: down fast, up slowly
        const u = time % 1, down = u < .1 ? u / .1 : u < .22 ? 1 : u < .6 ? 1 - (u - .22) / .38 : 0;
        press.position.y = Y(it.PRESS.x, it.PRESS.z) + 1.5 - .5 * smooth(down);
      }
      if (papers) papers.position.x = -((time * .55) % .8);
      for (const eye of eyes) lookOfEye(eye.mesh, eye.post, time);
      for (const c of clerks) if (time > c.next) { c.body.nod?.(); c.next = time + 2.6 + (c.next * 7 % 2); }
      // AFTER YOU: who speaks, and the crowd that lets you by
      if (free !== through) arrange(free);
      const near = you && Math.hypot(you.x - A.gate.x, you.z - gz) < 45;
      const who = Math.floor(time / 1.7) % 2, eye = stage.eye ?? you;
      // "after you" over one robot, "no, you" over the other, by turns; and the last of the crowd wonders where to queue
      for (let k = 0; k < 3; k++) {
        const show = near && (k === 2 ? through : k === who);
        const [x, z] = k === 2 ? THROUGH[0] : A.robots[k];
        // pulled along the line of sight, and made as much smaller: the same place on the screen, but in front of the gate
        const up = Y(x, z) + (k === 2 ? 1.62 : 2.15), dx = (eye?.x ?? x) - x, dy = (eye?.y ?? up) - up, dz = (eye?.z ?? z + 1) - z;
        const far = Math.hypot(dx, dy, dz) || 1, pull = Math.min(k === 2 ? .3 : 4, far * .6) / far;
        said.set(1 + k, { x: x + dx * pull, y: show ? up + dy * pull : -90, z: z + dz * pull, turn: Math.atan2(dx, dz), scale: 1 - pull });
      }
      said.flush();
      if (near) {
        stood.forEach((o, i) => { // they step aside for you, and back
          const dx = o.x + o.dx - you.x, dz = o.z + o.dz - you.z, d = Math.hypot(dx, dz);
          let tx = 0, tz = 0;
          const home = Math.hypot(o.x - you.x, o.z - you.z);
          if (home < 1.3) { const k = (1.3 - home) * .8 / (home || 1); tx = (o.x - you.x) * k; tz = (o.z - you.z) * k; }
          if (!tx && !tz && !o.dx && !o.dz) return;
          const ease = 1 - Math.exp(-8 * dt);
          o.dx += (tx - o.dx) * ease;
          o.dz += (tz - o.dz) * ease;
          if (Math.abs(o.dx) + Math.abs(o.dz) < .005 && !tx && !tz) o.dx = o.dz = 0;
          crowd.set(i, { x: o.x + o.dx, z: o.z + o.dz, y: Y(o.x, o.z) + (d < 1 ? Math.abs(Math.sin(time * 14 + i)) * .05 : 0) });
        });
      }
      // a shuffle that runs down the queue, every few seconds: one step forward, one step back
      if (near && !through) {
        const at = Math.floor(time * 14) % 260;
        for (let k = 0; k < 6; k++) {
          const i = at - k;
          if (i >= 0 && i < stood.length && !stood[i].dx) crowd.set(i, { y: Y(stood[i].x, stood[i].z) + Math.sin((k / 5) * Math.PI) * .09 });
        }
      }
      crowd.flush();
      const now = Math.floor(time * 2) % 4; // a step, a step, a step, and a rest
      if (now !== beat) {
        beat = now;
        steps.forEach((s, i) => [0, 1].forEach(side => {
          const [x, y, z, , r, g, bl, halo] = feet[i * 2 + side];
          lamps.set(FIRST + i * 2 + side, x, y, z, s.k === 2 - now ? .07 : 0, r, g, bl, halo);
        }));
      }
    },
    set() {},
    handle() {}, // what an eye does now is asked of the watch (lookOfEye)
    dispose() {
      gone = true;
      for (const mesh of [...meshes, ...eyes.map(one => one.mesh), press, papers]) mesh?.dispose();
      words.dispose();
      queueWords.dispose();
      for (const c of clerks) c.body.dispose?.();
    },
  };
}
