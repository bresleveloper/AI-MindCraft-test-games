// Beat 9: "Everybody IN!" It is evening, the lanterns are lit, and Moti holds his phone as far as his arm goes. The
// picture is taken at your answer: you in the middle, a little blurred, because you could not stand still. OUT's file.
import { heading } from '../actor.js';
import { photoGroup } from '../party.js';
import { W } from '../words.js';

export const LOOK = { x: .05, y: 1.72, z: -85.55, tx: .1, ty: 1.14, tz: -90.6, fov: 46 };
const KEY = 'aimindcraft-world-photo';
const MOTI = [-.78, -87.25];

export const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function group(w) {
  const loose = Boolean(w.o.flags.switchYou), list = w.crowd, g = photoGroup(list, loose);
  const lens = [LOOK.x, LOOK.z];
  w.robot.put(g.you.x, g.you.z, heading([g.you.x, g.you.z], lens));
  w.robot.walk('idle');
  w.robot.mood('moved');
  w.robot.look(lens[0], 1.6, lens[1]);
  w.moti.put(MOTI[0], MOTI[1], heading(MOTI, lens));
  w.moti.walk('idle');
  w.moti.arm('R', 1.65, .12, -.18); // the arm that holds the phone, at you
  w.moti.mood('smile');
  w.moti.look(lens[0], lens[1] + 0, lens[1]);
  w.moti.look();
  const at = (a, x, z) => { a.put(x, z, heading([x, z], lens)); a.walk('idle'); a.mood('smile'); a.look(); };
  // who thinks of no fish any more (fishZero): he stands among them and holds out what he does not have, very proud
  if (w.o.flags.fishZero) { at(w.moti, -.95, -89.35); w.moti.both(1.15, .45, .3); }
  at(w.roni, loose ? 5.2 : 1.12, loose ? -90.2 : -90.05);
  w.roni.arm('R', loose ? 0 : 2.2, .5, .3);
  at(w.shula, loose ? -5.0 : -1.08, loose ? -90.4 : -91.3);
  w.dog.put(loose ? 3.6 : .95, loose ? -87.6 : -89.2, heading([.95, -89.2], lens));
  w.dog.walk('sit');
  list.forEach((q, i) => {
    const [x, z] = g.at[i];
    Object.assign(q, { x, z, y: 0, yaw: heading([x, z], lens) + Math.sin(i * 7) * .08, arms: !loose && i % 5 === 2 ? 1 : 0, walking: 0, mouth: 43, shown: true });
  });
}

// the picture: eight moments laid over each other while you move a little, then the boxes of your eye.
// more: [[label, { x, y, z }, half, height, gold]] for whoever else your eye finds. keep: stored for after a reload.
// look: another camera; plain: no boxes of the party; draw(context, toPicture, project): whatever else is painted into it
export function capture(w, { more = [], keep = true, look = LOOK, plain = false, draw = null } = {}) {
  const { stage } = w, canvas = stage.engine.getRenderingCanvas();
  const before = { ...stage.eye };
  w.aim({ ...look, sx: 0, sy: 0 });
  const out = document.createElement('canvas');
  out.width = 1280;
  out.height = 720;
  const c = out.getContext('2d');
  const W0 = canvas.width, H0 = canvas.height, scale = Math.max(out.width / W0, out.height / H0);
  const sw = out.width / scale, sh = out.height / scale, sx = (W0 - sw) / 2, sy = (H0 - sh) / 2;
  const h = w.robot.holder, x0 = h?.position.x ?? 0, y0 = h?.position.y ?? 0;
  for (let i = 0; i < 8; i++) {
    if (h) { h.position.x = x0 + (i - 3.5) * .022; h.position.y = y0 + Math.sin(i * 1.9) * .01; }
    stage.render();
    c.globalAlpha = 1 / (i + 1);
    c.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
  }
  if (h) { h.position.x = x0; h.position.y = y0; }
  c.globalAlpha = 1;
  // PERSON, PERSON, DOG, YOU
  const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
  const toPhoto = p => ({ x: ((p.x / cw) * W0 - sx) * scale, y: ((p.y / ch) * H0 - sy) * scale, per: p.per * (H0 / ch) * scale });
  const box = (label, at, half, height, gold = false) => {
    const foot = stage.project({ x: at.x, y: at.y, z: at.z }), top = stage.project({ x: at.x, y: at.y + height, z: at.z });
    if (!foot || !top) return;
    const a = toPhoto(foot), b = toPhoto(top), x = b.x - half * b.per, width = half * 2 * b.per, height_ = a.y - b.y;
    const colour = gold ? '#FFE45C' : '#8FF5E1';
    c.lineWidth = gold ? 3.5 : 2.2;
    c.strokeStyle = colour;
    c.strokeRect(x, b.y, width, height_);
    c.font = '600 19px Bahnschrift, sans-serif';
    const tw = c.measureText(label).width + 12;
    c.fillStyle = colour;
    c.fillRect(x - 1, b.y - 23, tw, 23);
    c.fillStyle = '#04121F';
    c.fillText(label, x + 5, b.y - 6);
  };
  if (!plain) {
    box(W.person, { x: w.roni.x, y: 0, z: w.roni.z }, .34, 1.6);
    box(W.person, { x: w.shula.x, y: 0, z: w.shula.z }, .4, 1.92);
    box(W.dog, { x: w.dog.x, y: 0, z: w.dog.z }, .26, .92);
    box(W.you, { x: w.robot.x, y: 0, z: w.robot.z }, .46, 2.12, true);
    if (w.o.flags.fishZero) box(W.person, { x: w.moti.x, y: 0, z: w.moti.z }, .34, 1.6);
  }
  for (const one of more) box(...one);
  draw?.(c, p => { const q = stage.project(p); return q && toPhoto(q); });
  w.aim(before);
  const data = out.toDataURL('image/jpeg', .86);
  if (keep && !w.test) try { localStorage.setItem(KEY, data); } catch { /* storage can be off */ }
  return data;
}

export default {
  cues: ['photo'],
  enter(w) {
    w.tell.dark('night', 1, .01, true); // the evening comes while everybody gets in
    requestAnimationFrame(() => w.tell.dark('night', 0, 1.4, true));
    w.memo.shot = false;
    w.photo = null;
  },
  frame(w) {
    group(w);
    const c = w.choice();
    if (c?.scene === 'outPhoto' && !w.memo.shot) w.memo.shot = 'now';
  },
  after(w) {
    if (w.memo.shot !== 'now' || !w.robot.mesh) return;
    w.memo.shot = true;
    w.photo = capture(w);
    w.sound.play('shutter');
    w.tell.dark('sun', .9, .01, true);
    requestAnimationFrame(() => w.tell.dark('sun', 0, .7, true));
  },
  camera() {
    return { ...LOOK, cut: true };
  },
};
