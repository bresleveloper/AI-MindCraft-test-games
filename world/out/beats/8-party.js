// Beat 8: the garden is yours. Walk up to whom you like; they keep as far from you as they trust you. Whoever has not
// been heard has a bubble over the head, and Enter beside anybody gets an answer. So has each spot where you hear what
// became of a quest or a secret: you walk up to it, in any order (critique C5). Aunt Dina may kiss your ring. Moti waits
// with his phone. Mr. Levi may come for his heart. OUT's file.
import { along, groundAt, heading, length, lerp, smooth } from '../actor.js';
import { keep, stepBack, told } from '../party.js';
import { LOOK as HAT_LOOK } from '../hat.js';
import { CHAT, W } from '../words.js';
import * as makers from '../makers.js';

export const PHONE = [0, -92];
const REACH = 1.6; // m: beyond where they let you come, you can still be heard
const KIND = [null, 'he', 'she', 'child', 'she', 'old', 'he']; // by the outline of the body (cast/model.js, GUESTS)

// everybody who can be talked to: the crowd, and Shula, Roni and the dog. heard: has said it, here or as you passed
function people(w, far) {
  const talk = w.memo.talk ??= { said: new Map(), turn: {}, trusted: false }, list = [];
  const add = (key, x, z, high, reach, more) => list.push({ key, x, z, y: groundAt(x, z) + high, reach, ...more, heard: talk.said.has(key) || more?.thing?.stage === 'done' });
  for (const q of w.crowd) if (q.shown) add(q.id, q.x, q.z, 1.95, far + REACH, { q, thing: q.seat ? w.o.things.find(t => t.id === q.id) : null });
  if (w.shula.shown) add('shula', w.shula.x, w.shula.z, 2.1, 2.8);
  if (w.roni.shown) add('roni', w.roni.x, w.roni.z, 1.75, 2.8);
  if (w.dog.shown) add('pixel', w.dog.x, w.dog.z, 1.1, 2.4);
  return list;
}

function speak(w) {
  const p = w.memo.ready;
  if (!p) return false;
  const talk = w.memo.talk;
  let text = talk.said.get(p.key) ?? p.thing?.text ?? (p.q ? null : CHAT[p.key]);
  if (!text && !talk.trusted) {
    const trust = w.o.num.trust ?? 0;
    talk.trusted = true;
    text = CHAT[w.o.flags.switchYou ? 'loose' : trust >= 100 ? 'near' : trust >= 50 ? 'mid' : 'far'];
  }
  if (!text) {
    const kind = KIND[p.q.outline] ?? 'he', n = talk.turn[kind] ?? 0;
    text = CHAT[kind][n % CHAT[kind].length];
    talk.turn[kind] = n + 1;
  }
  talk.said.set(p.key, text);
  w.say(text);
  if (p.key === 'party:law:voice') startKiss(w); // Aunt Dina, asked from a distance
  if (p.key.startsWith('party:part:')) makers.start(w, p.key.slice('party:part:'.length), [p.x, p.z]);
  return true;
}

// you walked up to a maker's string: your body acts it out (out/makers.js)
function acted(w) {
  const was = w.memo.strings ??= {};
  for (const t of w.o.things) {
    if (!t.id?.startsWith?.('party:part:')) continue;
    if (was[t.id] === 'open' && t.stage === 'done') makers.start(w, t.id.slice('party:part:'.length), t.at);
    was[t.id] = t.stage;
  }
}

// over the heads: the one Enter talks to now, and the few nearest whom you have not heard
function bubbles(w, cue) {
  const open = cue === 'party' && !w.o.card, you = w.you;
  const d = p => Math.hypot(you.x - p.x, you.z - p.z), list = open ? people(w, keep(w.o.num.trust, w.o.flags.switchYou)) : [];
  const ready = list.filter(p => d(p) <= p.reach).sort((a, b) => a.heard - b.heard || d(a) - d(b))[0] ?? null;
  w.memo.ready = ready;
  const shown = list.filter(p => p !== ready && !p.heard && d(p) < 16).sort((a, b) => d(a) - d(b)).slice(0, 6);
  if (ready) shown.push(ready);
  // a spot that has not been heard says so from afar; walking up to it is all there is to do
  const spots = open ? w.echoes.filter(e => !e.heard && d(e) < 40).map(e => ({ key: `echo:${e.id}`, x: e.x, y: groundAt(e.x, e.z) + e.top + .2, z: e.z, echo: true })) : [];
  w.dom.talk([...spots, ...shown].flatMap(p => { const at = w.stage.project({ x: p.x, y: p.y, z: p.z }); return at ? [{ key: p.key, x: at.x, y: at.y, ready: p === ready, echo: p.echo }] : []; }), W.talk, () => speak(w));
}

// Aunt Dina, when you never lie (her line at a party: the voice law): as you meet her she comes up to you, however much
// you are trusted, goes up on her toes and kisses your ring. Once
const KISS = 1.5; // s, from the moment she is there
function startKiss(w) {
  const k = w.memo.kiss ??= { was: null };
  if (w.o.laws?.voice === 'never' && !k.had) Object.assign(k, { had: true, on: true, t: 0, wait: 0, side: 0, heard: false });
}
// q: her body → where she wants to be while she kisses, or null
function kiss(w, q) {
  const k = w.memo.kiss ??= { was: null };
  const stage = w.o.things.find(t => t.id === q.id)?.stage;
  if (k.was === 'open' && stage === 'done') startKiss(w); // you have walked up to her
  k.was = stage ?? k.was;
  if (!k.on) return null;
  // beside you, a little to the camera's side of you: behind your back she would not be seen
  const you = w.you, eye = w.stage.eye, v = Math.hypot(you.x - eye.x, you.z - eye.z) || 1;
  const fx = (you.x - eye.x) / v, fz = (you.z - eye.z) / v;
  if (!k.side) k.side = (q.z - you.z) * fx - (q.x - you.x) * fz >= 0 ? 1 : -1;
  const at = { x: you.x - k.side * fz * .62 - fx * .15, z: you.z + k.side * fx * .62 - fz * .15 };
  if (Math.hypot(q.x - at.x, q.z - at.z) < .2 || k.t) k.t += w.dt;
  else k.wait += w.dt;
  if (k.t > KISS || k.wait > 5) k.on = false; // you ran away: another time, then
  return at;
}
const LEVI = [[-7.6, -73.2], [-5.2, -77.2], [-2.6, -79.6], [.05, -80.45]];
const LEVI_DRESS = { outline: 4, shirt: [.16, .19, .24], trousers: [.08, .06, .05], hair: [.78, .76, .72] };

export default {
  cues: ['party', 'levi'],
  enter(w, cue) {
    if (cue === 'levi') w.memo.levi = { t: 0 };
  },
  leave(w) {
    w.memo.ready = null;
    w.memo.act = null;
    w.dom.talk();
    for (const q of w.crowd) q.tilt = 0;
    if (w.memo.kiss) w.memo.kiss.on = false;
  },
  after: bubbles, // the camera has been aimed: the bubbles lie on what is seen
  key(w, e) { return (e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && !w.o.card && speak(w); },
  frame(w, cue) {
    const you = w.you, far = keep(w.o.num.trust, w.o.flags.switchYou);
    // the guests: by trust they stand near or far, and nobody says a word about it
    const dina = w.crowd.find(q => q.id === 'party:law:voice' && q.shown), kissing = dina ? kiss(w, dina) : null;
    for (const q of w.crowd) {
      const to = q === dina && kissing;
      const [tx, tz] = to ? [to.x, to.z] : stepBack(q.hx, q.hz, you.x, you.z, far);
      const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz), step = Math.min(d, (to ? 3.2 : 1.5) * w.dt);
      if (d > .05) { q.x += (dx / d) * step; q.z += (dz / d) * step; }
      const close = Math.hypot(you.x - q.x, you.z - q.z);
      const want = d > .08 ? heading([0, 0], [dx, dz]) : close < far + 3 || to ? heading([q.x, q.z], [you.x, you.z]) : q.hyaw;
      q.yaw += Math.atan2(Math.sin(want - q.yaw), Math.cos(want - q.yaw)) * Math.min(1, w.dt * (to ? 10 : 4));
      q.walking = d > .08 ? .5 : 0;
      q.arms = close < 2.4 && far <= 1.5 && (q.i % 4 === 0) ? .9 : 0; // somebody waves
    }
    if (dina) {
      const k = w.memo.kiss, up = kissing ? smooth(k.t / .35) * (1 - smooth((k.t - (KISS - .35)) / .35)) : 0;
      dina.tilt = .26 * up;
      dina.arms = .3 * up;
      if (up > .5) dina.mouth = 42;
      dina.y = up ? groundAt(dina.x, dina.z) + .2 * up : null;
      if (up > .9 && !k.heard) { k.heard = true; w.sound.play('kiss'); }
      if (up) {
        w.robot.flash = [1, .45, .66, .32 * up];
        w.robot.mood('moved');
        w.robot.look(dina.x, 1.6, dina.z);
      }
    }
    // Moti, with his phone, where the light is last
    const close = Math.hypot(you.x - PHONE[0], you.z - PHONE[1]);
    w.moti.put(PHONE[0], PHONE[1], close < 9 ? heading(PHONE, [you.x, you.z]) : Math.PI);
    w.moti.walk('idle');
    // (if VERSION 2 lives in it now, he holds it out to be seen: it has a hat on)
    const out = Boolean(w.o.flags.hatFriend);
    w.moti.arm('R', ...(out ? [.5, 1.15, .1] : [1.35, .85, .05]));
    w.moti.mood(close < 7 ? 'smile' : null);
    const hand = w.moti.node('hand.R')?.getAbsolutePosition();
    const fwd = out ? .11 : 0, at = hand && [hand.x - Math.sin(w.moti.yaw) * fwd, hand.y + (out ? .03 : 0), hand.z - Math.cos(w.moti.yaw) * fwd];
    if (at) w.props.phone(at[0], at[1] + .05, at[2], w.moti.yaw + (out ? 0 : Math.PI), -.2);
    if (at && out) w.hat.onPhone(at[0], at[1] + .135, at[2], w.moti.yaw);
    w.memo.phone = at ?? null;
    if (!kissing) w.robot.look();
    if (cue !== 'levi') {
      acted(w);
      makers.act(w);
      // after LEFT AND LEFT they clap
      if (w.memo.act?.key === 'legs strays' && w.memo.act.t > 2.4) for (const q of w.crowd) if (q.shown && Math.hypot(you.x - q.x, you.z - q.z) < 9) q.arms = .7 + .3 * Math.abs(Math.sin(w.t * 9 + q.i));
      return;
    }
    levi(w);
  },
  camera(w, cue) {
    if (cue !== 'levi') {
      const act = makers.shot(w);
      if (told(w.o.beat, 'hatRival')) return { ...HAT_LOOK, glide: 1.2, key: 'hat' };
      // the line of his phone: looked at, hat and all
      if (told(w.o.beat, 'hatFriend') && w.memo.phone) {
        const [x, y, z] = w.memo.phone, f = [-Math.sin(w.moti.yaw), -Math.cos(w.moti.yaw)];
        return { x: x + f[0] * 1.25 - f[1] * .25, y: y + .35, z: z + f[1] * 1.25 + f[0] * .25, tx: x, ty: y + .12, tz: z, fov: 40, glide: 1.2, key: 'phone' };
      }
      return act;
    }
    const you = w.you;
    return { x: you.x + .25, y: 1.85, z: you.z + 3.7, tx: you.x - .75, ty: 1.05, tz: you.z - .15, fov: 42, glide: 1.2 };
  },
};

function levi(w) {
  const m = w.memo.levi ?? (w.memo.levi = { t: 0 }), you = w.you, lost = w.o.flags.lostHeart;
  m.t += w.dt;
  const path = [...LEVI.slice(0, -1), [you.x - 1.15, you.z + .05]];
  const s = Math.min(length(path), m.t * (lost ? 4.2 : 2.4)), p = along(path, s);
  const c = w.choice(), there = p.done;
  const q = { id: 'levi', ...LEVI_DRESS, x: p.x, z: p.z, yaw: there ? heading([p.x, p.z], [you.x, you.z]) : p.yaw, y: null, walking: there || lost ? 0 : .6, arms: 0, mouth: c ? 43 : 42, phase: 2.3, shown: true };
  if (c?.scene === 'outLevi' && c.id === 'his') q.arms = .35 + .12 * Math.max(0, Math.sin(w.cardSince * 9)) * (w.cardSince < 2 ? 1 : 0); // two taps
  w.extra.push(q);
  if (lost) w.props.scooter(p.x + (there ? .55 : 0), there ? .06 : .02, p.z + (there ? .35 : 0), q.yaw);
  w.robot.put(you.x, you.z, heading([you.x, you.z], [p.x, p.z]));
  w.robot.look(p.x, 1.45, p.z);
  w.robot.mood('moved');
  if (c?.scene === 'outLevi' && c.id === 'give') w.robot.flash = [1, .55, .2, .35 * (.6 + .4 * Math.sin(w.cardSince * 6))]; // the waltz
  w.robot.arm('R', lerp(0, .5, smooth((m.t - 2) / 1)), .4, .1);
}
