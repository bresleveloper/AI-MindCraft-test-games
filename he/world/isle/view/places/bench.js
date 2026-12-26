// bench: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The bench, its lamp, the pencil lines and the footprints are ART's .glb (view/marks.js); the giant is view/giant.js's.
// Here: the screen on the bench. Inside, people are only on glass: this is Shula in her garage outside, mending, and on
// her own bench beside her the body as far as you have it (art direction, 5 and 6; bible.md, "Shula mounts the real
// thing in her garage"). Beside it, the treadmill: a belt that runs by itself, its plate, a lamp that goes round.
import { sign } from '../../../view/text.js';
import { heightAt } from '../../land.js';
import { BENCH, TREADMILL } from '../../places/bench.js';
import { plate, signs } from '../toys.js';

const W = 640, H = 388, FAR = 130; // the canvas; drawn only when you are this near (m)

function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// the garage, the rain outside its window, the tools on the wall
function room(g, t) {
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#CDB99A'); wall.addColorStop(1, '#927A5E');
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  g.fillStyle = '#8EA6B8'; g.fillRect(26, 34, 150, 128); // the window: a grey day, and rain
  g.strokeStyle = 'rgba(235, 244, 255, .75)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = 30 + (i * 53) % 142, y = 36 + ((i * 41 + t * 260) % 120);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 10); g.stroke();
  }
  g.strokeStyle = '#5E4632'; g.lineWidth = 9; g.strokeRect(26, 34, 150, 128);
  g.lineWidth = 6; g.beginPath(); g.moveTo(101, 34); g.lineTo(101, 162); g.stroke();
  g.fillStyle = '#7C6247'; g.fillRect(424, 28, 196, 92); // the pegboard
  g.fillStyle = '#4A3524';
  for (let x = 436; x < 614; x += 16) for (let y = 40; y < 114; y += 16) g.fillRect(x, y, 3, 3);
  g.strokeStyle = '#3D2B1D'; g.lineCap = 'round'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(456, 52); g.lineTo(456, 104); g.moveTo(494, 62); g.lineTo(494, 104); g.stroke();
  g.lineWidth = 7; g.beginPath(); g.arc(456, 48, 9, .6, Math.PI * 2 - .6); g.stroke(); // a spanner
  g.fillStyle = '#3D2B1D'; g.fillRect(478, 48, 34, 16); // a hammer
  g.beginPath(); g.moveTo(530, 50); g.lineTo(604, 78); g.lineTo(600, 92); g.lineTo(530, 72); g.fill(); // a saw
  const glow = g.createRadialGradient(330, 30, 4, 330, 46, 190);
  glow.addColorStop(0, 'rgba(255, 236, 190, .85)'); glow.addColorStop(1, 'rgba(255, 236, 190, 0)');
  g.fillStyle = glow; g.fillRect(140, 0, 380, 240);
  g.strokeStyle = '#3D2B1D'; g.lineWidth = 3; g.beginPath(); g.moveTo(330, 0); g.lineTo(330, 22); g.stroke();
  g.fillStyle = '#E9B44C'; g.beginPath(); g.moveTo(304, 40); g.quadraticCurveTo(330, 8, 356, 40); g.fill();
}

// the body on her bench: what you have, filled; what is missing, dashed
function body(g, parts) {
  const made = () => { g.fillStyle = '#E4ECF8'; g.strokeStyle = '#4F689A'; g.lineWidth = 4; g.setLineDash([]); };
  const want = () => { g.fillStyle = 'rgba(255, 250, 235, .12)'; g.strokeStyle = '#FFF6E2'; g.lineWidth = 3; g.setLineDash([9, 7]); };
  const piece = (has, path) => { (has ? made : want)(); path(); g.fill(); g.stroke(); };
  piece(parts.legs, () => { g.beginPath(); g.roundRect(470, 270, 26, 46, 9); g.roundRect(512, 270, 26, 46, 9); });
  piece(parts.arms, () => { g.beginPath(); g.roundRect(436, 196, 22, 78, 11); g.roundRect(550, 196, 22, 78, 11); });
  piece(true, () => round(g, 464, 190, 80, 84, 20)); // the chest itself is there
  piece(parts.heart, () => { const x = 504, y = 224; g.beginPath(); g.moveTo(x, y + 26); g.bezierCurveTo(x - 36, y + 2, x - 18, y - 24, x, y - 6); g.bezierCurveTo(x + 18, y - 24, x + 36, y + 2, x, y + 26); });
  if (parts.heart) { g.fillStyle = '#FF5C7A'; g.fill(); }
  piece(true, () => { g.beginPath(); g.arc(504, 152, 36, 0, Math.PI * 2); });
  g.setLineDash([]);
  g.lineWidth = 7; g.strokeStyle = parts.eye ? '#FFB84D' : '#97A7C4';
  g.beginPath(); g.arc(504, 152, 14, 0, Math.PI * 2); g.stroke();
  if (parts.voice) { g.strokeStyle = '#FFB84D'; g.lineWidth = 4; for (const r of [48, 58]) { g.beginPath(); g.arc(504, 152, r, -.5, .5); g.stroke(); g.beginPath(); g.arc(504, 152, r, Math.PI - .5, Math.PI + .5); g.stroke(); } }
}

// Shula: shoulders like a door, blue overalls, goggles, an orange scarf that flies, a spanner, three screws in her mouth
function shula(g, t) {
  const bob = Math.sin(t * 1.7) * 2.5, wiping = (t % 9) > 6.6, blink = (t % 3.7) < .13;
  g.save(); g.translate(0, bob);
  const skin = '#D99E78', blue = '#2F5DA8';
  g.fillStyle = '#EDE5D5'; // her shirt
  g.beginPath(); g.moveTo(182, 390); g.lineTo(196, 250); g.quadraticCurveTo(204, 218, 244, 214); g.lineTo(336, 214); g.quadraticCurveTo(376, 218, 384, 250); g.lineTo(398, 390); g.fill();
  g.fillStyle = blue;
  g.beginPath(); g.moveTo(228, 390); g.lineTo(232, 276); g.lineTo(348, 276); g.lineTo(352, 390); g.fill();
  g.strokeStyle = blue; g.lineWidth = 16; g.beginPath(); g.moveTo(240, 282); g.lineTo(230, 222); g.moveTo(340, 282); g.lineTo(350, 222); g.stroke();
  g.fillStyle = '#E3B44E'; for (const x of [242, 338]) { g.beginPath(); g.arc(x, 286, 7, 0, 7); g.fill(); }
  g.strokeStyle = '#1F437D'; g.lineWidth = 3; round(g, 266, 306, 48, 36, 6); g.stroke();
  g.fillStyle = skin; g.fillRect(268, 184, 44, 40); // neck
  g.beginPath(); g.ellipse(290, 142, 50, 60, 0, 0, Math.PI * 2); g.fill(); // face
  g.fillStyle = '#3B2A22'; // hair, short and tied back
  g.beginPath(); g.ellipse(290, 108, 56, 38, 0, Math.PI, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(238, 134, 13, 34, .15, 0, Math.PI * 2); g.ellipse(342, 134, 13, 34, -.15, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4C3B2C'; g.lineWidth = 9; g.beginPath(); g.moveTo(236, 108); g.quadraticCurveTo(290, 90, 344, 108); g.stroke(); // goggles
  for (const x of [266, 316]) {
    g.fillStyle = '#A8D8EA'; g.beginPath(); g.arc(x, 100, 18, 0, 7); g.fill();
    g.strokeStyle = '#B9BEC6'; g.lineWidth = 6; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(x, 100, 10, 3.6, 4.7); g.stroke();
  }
  g.strokeStyle = '#2A1D18'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); for (const x of [268, 312]) { g.moveTo(x - 11, 132); g.quadraticCurveTo(x, 126, x + 11, 131); } g.stroke(); // brows
  g.fillStyle = '#231815';
  for (const x of [269, 311]) { if (blink) g.fillRect(x - 6, 146, 12, 3); else { g.beginPath(); g.arc(x, 146, 5.5, 0, 7); g.fill(); } }
  g.strokeStyle = '#B8765A'; g.lineWidth = 4; g.beginPath(); g.moveTo(291, 150); g.lineTo(286, 166); g.lineTo(295, 168); g.stroke(); // nose
  g.strokeStyle = '#8E4A3C'; g.lineWidth = 5; g.beginPath(); g.moveTo(272, 184); g.quadraticCurveTo(290, 190, 308, 183); g.stroke(); // mouth
  for (const [x, a] of [[275, .75], [292, -.08], [309, -.8]]) { // three screws in it, heads out
    g.save(); g.translate(x, 185); g.rotate(a); g.scale(.78, .68); // short, so that they sit in her lips and are no beard
    g.fillStyle = '#3A3F4A'; g.fillRect(-5, -1, 10, 30); g.beginPath(); g.roundRect(-11, 27, 22, 11, 3); g.fill();
    g.fillStyle = '#E3E7EE'; g.fillRect(-3, 0, 6, 28); g.fillRect(-9, 29, 18, 7);
    g.strokeStyle = '#5B616D'; g.lineWidth = 2; for (let y = 7; y < 27; y += 5) { g.beginPath(); g.moveTo(-4, y); g.lineTo(4, y + 3); g.stroke(); }
    g.restore();
  }
  g.fillStyle = '#F28A2E'; // the scarf
  g.beginPath(); g.moveTo(252, 210); g.quadraticCurveTo(290, 236, 330, 208); g.lineTo(336, 228); g.quadraticCurveTo(290, 254, 244, 228); g.fill();
  const f = Math.sin(t * 6) * 9, f2 = Math.sin(t * 6 + 1.6) * 12;
  g.beginPath(); g.moveTo(324, 214); g.bezierCurveTo(368, 206 + f, 386, 228 - f, 420, 204 + f2); g.lineTo(424, 228 + f2); g.bezierCurveTo(392, 248 - f, 366, 232 + f, 326, 236); g.fill();
  // her arms: she holds the spanner, or she wipes her hands
  g.strokeStyle = '#EDE5D5'; g.lineWidth = 34; g.lineCap = 'round';
  const hand = wiping ? [276 + Math.sin(t * 13) * 9, 318] : [164, 232 + Math.sin(t * 2.3) * 5], other = wiping ? [312 - Math.sin(t * 13) * 9, 322] : [378, 368];
  g.beginPath(); g.moveTo(208, 246); g.quadraticCurveTo(170, 310, hand[0], hand[1]); g.moveTo(372, 246); g.quadraticCurveTo(410, 310, other[0], other[1]); g.stroke();
  g.fillStyle = skin; for (const [x, y] of [hand, other]) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); }
  if (wiping) { g.fillStyle = '#F7F4EC'; g.beginPath(); g.ellipse(294, 320, 26, 15, Math.sin(t * 9) * .5, 0, 7); g.fill(); } else {
    g.strokeStyle = '#B9C2CF'; g.lineWidth = 11; g.beginPath(); g.moveTo(hand[0] + 8, hand[1] + 30); g.lineTo(hand[0] - 14, hand[1] - 52); g.stroke();
    g.lineWidth = 9; g.beginPath(); g.arc(hand[0] - 17, hand[1] - 63, 12, -.4, Math.PI * 1.45, false); g.stroke();
    g.fillStyle = skin; g.beginPath(); g.arc(hand[0], hand[1], 14, 0, 7); g.fill();
  }
  g.restore();
}

function paint(g, t, parts) {
  room(g, t);
  g.fillStyle = '#6E4F33'; g.fillRect(400, 316, 240, 72); // her bench
  g.fillStyle = '#A77C52'; g.fillRect(400, 316, 240, 9);
  body(g, parts);
  shula(g, t);
  g.setLineDash([]);
  g.strokeStyle = '#141A2C'; g.lineWidth = 16; round(g, 4, 4, W - 8, H - 8, 26); g.stroke(); // a call, and it is live
  g.fillStyle = t % 1.6 < 1 ? '#5CF2A5' : '#2E7A57'; g.beginPath(); g.arc(34, 30, 7, 0, 7); g.fill();
}

// all the words here are one table, for the Hebrew version
export const WORDS = { learn: 'LEARN TO WALK', floor: 'A PERFECT FLOOR' };
Object.assign(WORDS, {"learn":"לומדים ללכת","floor":"רצפה מושלמת"});
const PALE = '#EAF6FF', SLATE = '#27305C', INK = '#1B1F3A', MINT = '#8FF5E1', STEP = 1;

// ---- the treadmill: its frame, rails and plate stand still; the stripes of its belt run -----------------------------
function treadmill(stage, kit) {
  const { x, z, long, wide } = TREADMILL, y = heightAt(x, z), b = kit.build();
  const white = () => b.paint(PALE, MINT, { glow: .16, power: 1.1 });
  const slate = () => b.paint(SLATE, MINT, { glow: .22, power: 1.2 });
  slate(); b.box(x, y + .11, z, long * 2 + .5, .22, wide * 2 + .5, { bevel: .08 });
  b.paint(INK, MINT, { glow: .1 }); b.box(x, y + .25, z, long * 2, .06, wide * 2, { bevel: 0 });
  white(); for (const s of [-1, 1]) b.tube([[x + s * long, y + .2, z - wide], [x + s * long, y + .2, z + wide]], .16, 8);
  for (const s of [-1, 1]) { // a rail along each side
    const at = z + s * (wide + .18);
    white(); for (const e of [-1, 1]) b.box(x + e * long, y + .72, at, .1, 1.2, .1, { bevel: .03 });
    b.paint(MINT, PALE, { glow: .9 }); b.tube([[x - long, y + 1.3, at], [x + long, y + 1.3, at]], .045, 6);
  }
  slate(); b.box(x + long + .55, y + .85, z, .14, 1.7, .14, { bevel: .04 }); // the console's stalk
  white(); b.box(x + long + .55, y + 1.95, z, .12, .76, 2.1, { bevel: .03 });
  const still = b.done('bench treadmill', { cast: false });
  const run = kit.build();
  run.paint(MINT, PALE, { glow: .8 });
  for (let k = 0; k * STEP < long * 2 - STEP; k++) run.box(x - long + .2 + k * STEP, y + .29, z, .14, .02, wide * 1.7, { bevel: 0 });
  const stripes = run.done('bench treadmill belt', { cast: false });
  const words = signs(stage, kit, 'bench treadmill words', [{ x: x + long + .47, y: y + 1.95, z, face: Math.PI / 2, w: 2, h: .68, paint: plate(INK, MINT, [[WORDS.learn, .42, PALE, .36], [WORDS.floor, .24, MINT, .76]]) }]);
  return {
    update(time) { stripes.position.x = (time * 1.6) % STEP; },
    dispose() { still.dispose(); stripes.dispose(); words.dispose(); },
  };
}

export function* build({ stage, kit }) {
  const [X, Z] = BENCH, y = heightAt(X, Z), cam = sign(stage, W, H);
  cam.draw(g => paint(g, 0, {}));
  yield;
  // the glass of ART's screen: at_screen in lm_bench.glb, 8.6 x 5.2 m, facing south
  const cx = X + 9.6, cy = y + 10.8, cz = Z - 4.02, w = 4.3, h = 2.6;
  const screen = kit.picture('isle bench screen', [{ p: [[cx - w, cy - h, cz], [cx + w, cy - h, cz], [cx + w, cy + h, cz], [cx - w, cy + h, cz]], n: [0, 0, 1] }], cam.texture, { level: 1 });
  yield;
  const belt = treadmill(stage, kit);
  let clock = 0, last = -1;
  return {
    update(you, dt) {
      clock += dt;
      belt.update(clock);
      const tick = Math.floor(clock * 8);
      if (tick === last || Math.hypot(you.x - X, you.z - Z) > FAR) return;
      last = tick;
      cam.draw(g => paint(g, clock, you.parts ?? {}));
    },
    set() {}, handle() {},
    dispose() { screen.material.dispose(); screen.dispose(); cam.texture.dispose(); belt.dispose(); },
  };
}
