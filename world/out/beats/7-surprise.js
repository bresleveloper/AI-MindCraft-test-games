// Beat 7: SURPRISE. Everybody you found comes up from behind the bushes. Then the piece of cake, or the numbers you
// turn off. OUT's file.
import { heading, lerp, smooth } from '../actor.js';
import { W } from '../words.js';

const YOU = [1.35, -80.7], MOTI = [.15, -81.0], CENTRE = [3.0, -86.5];

export default {
  cues: ['surprise'],
  enter(w) {
    w.warp(YOU[0], YOU[1], heading(YOU, CENTRE));
    w.memo.shout = w.t;
    w.memo.seen = null;
    const hides = Object.entries(w.anchors).filter(([n]) => n.startsWith('garden_hide_')).map(([, a]) => [a.x, a.z]);
    w.memo.jumps = new Map(w.crowd.map((q, i) => {
      const from = hides.length ? hides.reduce((best, h) => (Math.hypot(h[0] - q.hx, h[1] - q.hz) + (i % 3) * 1.5 < Math.hypot(best[0] - q.hx, best[1] - q.hz) ? h : best)) : [q.hx, q.hz];
      return [q.id, { from, delay: (i * .618) % .45 }];
    }));
    w.confetti.burst([2.6, .2, -84.8], w.stage.now.time);
    w.sound.play('cheer');
    w.sound.play('pop');
  },
  frame(w) {
    const t = w.t - (w.memo.shout ?? w.t), c = w.choice();
    w.robot.put(YOU[0], YOU[1], heading(YOU, CENTRE));
    w.robot.walk('idle');
    w.robot.mood('moved');
    w.moti.put(MOTI[0], MOTI[1], heading(MOTI, CENTRE));
    w.moti.walk('idle');
    if (t > .5 && t < 4.5) w.moti.both(2.5 + .15 * Math.sin(t * 9), .2, .5); // he makes his face, as practised
    w.moti.mood(t < 4 ? 'open' : 'smile');
    const k = smooth((t - .6) / 1.3);
    w.roni.put(lerp(8.9, 2.55, k), lerp(-80.5, -81.05, k), heading([2.55, -81.05], t > 2 ? YOU : CENTRE));
    w.roni.walk(k > 0 && k < 1 ? 'walk' : 'idle', 3);
    w.roni.mood('smile');
    if (t > 2) w.roni.arm('L', 1.2, .5, .25); // she holds on to you
    w.robot.look(t < 2.5 ? CENTRE[0] : w.roni.x, 1.4, t < 2.5 ? CENTRE[1] : w.roni.z);
    for (const q of w.crowd) {
      const j = w.memo.jumps?.get(q.id);
      if (!j) continue;
      const k = Math.min(1, Math.max(0, (t - j.delay) / 1.15)), e = smooth(k);
      Object.assign(q, {
        x: lerp(j.from[0], q.hx, e), z: lerp(j.from[1], q.hz, e), y: Math.sin(Math.PI * k) * 1.25 + (k >= 1 && t < 3.2 ? Math.abs(Math.sin(t * 9 + q.i)) * .12 : 0),
        yaw: heading([q.x, q.z], YOU), arms: t < 3.6 ? 1 : Math.max(0, 1 - (t - 3.6)) * (q.i % 2 ? 1 : .35), mouth: t < 2.6 ? 42 : 43, shown: true,
      });
    }
    if (c?.scene !== 'outSurprise') return;
    const s = w.cardSince;
    if (c.id === 'cake') {
      const k2 = smooth((s - .7) / .8), f = [-Math.sin(w.robot.yaw), -Math.cos(w.robot.yaw)];
      w.robot.put(YOU[0], YOU[1], heading(YOU, MOTI));
      w.robot.arm('R', .85, .7 * (1 - k2) + .2, .05);
      w.moti.put(MOTI[0], MOTI[1], heading(MOTI, YOU));
      w.moti.both(.55 * k2, 1.1 * k2, -.1);
      const a = { x: YOU[0] + f[0] * .2 - .45, y: 1.12, z: YOU[1] - .1 }, b = { x: MOTI[0] + .36, y: .93, z: MOTI[1] + .04 };
      w.props.slice(lerp(a.x, b.x, k2), lerp(a.y, b.y, k2), lerp(a.z, b.z, k2), .5);
      w.moti.mood(s > 1.5 ? 'talk' : 'smile');
    } else if (c.id === 'stand' && s < 2.6) {
      // what your eye makes of it, once more, before you turn the numbers off
      const near = w.crowd.filter(q => w.memo.seen?.includes(q.id));
      near.forEach((q, i) => { if (s > .25 * i) w.box(`p${i}`, `${W.person} 0.99`, q.x, .02, q.z, .36, 1.75); });
      if (s > .6) w.box('p2', `${W.person} 0.98`, w.moti.x, 0, w.moti.z, .32, 1.55);
      if (s > .9) w.box('dog', `${W.dog} 1.00`, w.dog.x, 0, w.dog.z, .24, .9);
    }
  },
  // the two your eye names: the nearest ones on the left of the picture, where nothing stands in front of them
  after(w) {
    if (w.memo.seen) return;
    const c = w.choice();
    if (c?.scene !== 'outSurprise' || c.id !== 'stand') return;
    const width = w.stage.engine.getRenderingCanvas().clientWidth;
    w.memo.seen = w.crowd.map(q => ({ id: q.id, at: w.stage.project({ x: q.x, y: 1.2, z: q.z }) }))
      .filter(o => o.at && o.at.x > width * .05 && o.at.x < width * .25)
      .sort((a, b) => b.at.per - a.at.per).slice(0, 2).map(o => o.id);
  },
  camera(w) {
    const c = w.choice();
    if (c?.scene === 'outSurprise' && c.id === 'cake') return { x: 1.45, y: 1.7, z: -77.55, tx: .75, ty: 1.15, tz: -80.95, fov: 40, glide: 1.1, key: 'cake' };
    return { x: -1.55, y: 3.05, z: -74.6, tx: 2.55, ty: .95, tz: -86, fov: 52, glide: 1.0 };
  },
};
