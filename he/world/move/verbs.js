// The new verbs: ping, dash, grab, call, and hover (architecture.md, section 5). Fixed steps, pure; walk.js calls it once a
// step, before it moves you. MOVE's file.
//
//   s.parts   what you wear: { eye, legs, arms, heart, voice }, each true or its maker: 'socks' 'strays' 'wardens'. PLAY sets
//             it. ARMS and HEART have no key in M1
//   s.dash    a dash under way, or null. walk.js takes vx and vz from it
//   s.belts, s.pads, s.bars, s.bumpers   what an activity has put in your way (toys.js). s.slow: your top speed under a weight
//   s.hover   with a heart, Space held as you fall: you glide (walk.js brings you down gently)
//
// A verb without its part does nothing and says { type: 'cannot', verb }. A press a moment too early still counts.
// call → { type: 'call', x, y, z, r }. grab: a ride along a cable, { type: 'grab', on } and toys.js's zip().
import { TUNE as T } from '../tune.js';
import { heightAt } from '../world/here.js';
import { cableAt, grabCable } from './toys.js';

export const freshMoves = () => ({
  parts: {}, pingAt: -99, pingWish: 0, dash: null, dashCool: 0, dashWish: 0, airDashed: false, dashes: 0,
  callAt: -99, callWish: 0, grabWish: 0, zip: null, zipAt: -99, canRide: false,
  belts: [], pads: [], bars: [], bumpers: [], slow: 0, pull: 0, lane: null, hover: false,
});

// "from high up (the Sill, a mast) as far as you can see": the land lies well below in three of eight directions
export function highUp(x, y, z) {
  let below = 0;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (heightAt(x + Math.sin(a) * T.pingLook, z + Math.cos(a) * T.pingLook) < y - T.pingDrop) below++;
  }
  return below >= 3;
}

// the way a dash goes: where you push, else where you face (in classic mode: where you face, or back)
function heading(s, keys) {
  if (keys.classic) return s.heading + (keys.down && !keys.up ? Math.PI : 0);
  const ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), iz = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  return ix || iz ? (keys.yaw ?? s.heading) + Math.atan2(-ix, iz) : s.heading;
}

// DASH: a leap of 14 m, level, through the air too (once until you land). The strays' legs go farther and drift left
function startDash(s, keys, events) {
  const way = heading(s, keys), stray = s.parts.legs === 'strays', far = stray ? T.dashStrays : T.dashDist;
  s.dash = {
    way, left: far, speed: far / T.dashTime, turn: stray ? (T.dashDrift * Math.PI) / 180 / T.dashTime : 0,
    wait: s.dashes ? 0 : T.firstDash, vx: 0, vz: 0, // the very first one gathers itself for a moment
  };
  s.dashes = (s.dashes ?? 0) + 1;
  if (!s.ground) s.airDashed = true;
  if (!keys.classic) s.heading = way;
  events.push({ type: 'dash', x: s.x, y: s.y, z: s.z, dx: -Math.sin(way), dz: -Math.cos(way), far, first: s.dashes === 1, air: !s.ground });
}

// how far it goes this step
function advance(d, dt) {
  if (d.wait > 0) { d.wait -= dt; d.vx = d.vz = 0; return; }
  d.way += d.turn * dt;
  const move = Math.min(d.left, d.speed * dt);
  d.left -= move;
  d.vx = (-Math.sin(d.way) * move) / dt;
  d.vz = (-Math.cos(d.way) * move) / dt;
}

// it is over (or cut short): you keep going at `speed`, and you come out of it sprinting
export function endDash(s, speed) {
  const d = s.dash;
  if (!d) return;
  s.dash = null;
  s.dashCool = T.dashCool;
  s.vx = -Math.sin(d.way) * speed;
  s.vz = -Math.cos(d.way) * speed;
  s.runTime = Math.max(s.runTime ?? 0, T.sprintAfter + 0.5);
}

export function step(s, keys, dt) { // (state, keys, seconds) → events
  const events = [], parts = s.parts ?? {};
  const cannot = verb => events.push({ type: 'cannot', verb });
  s.dashCool = Math.max(0, (s.dashCool ?? 0) - dt);
  if (s.ground && !s.dash) s.airDashed = false;

  if (keys.ping) { if (parts.eye) s.pingWish = T.verbWish * 2; else cannot('ping'); }
  if (s.pingWish > 0) {
    if (s.time - (s.pingAt ?? -99) >= T.pingCool) {
      s.pingWish = 0;
      s.pingAt = s.time;
      const far = highUp(s.x, s.y, s.z);
      const r = (far ? T.pingFar : T.pingNear) + (s.gifts?.dial ? 10 : 0); // the gift of job dial: 10 m farther
      events.push({ type: 'ping', x: s.x, y: s.y, z: s.z, r, far });
    } else s.pingWish -= dt;
  }

  if (keys.dash && !s.zip) { if (parts.legs) s.dashWish = T.verbWish; else cannot('dash'); }
  if (s.dashWish > 0) {
    if (!s.dash && !(s.dashCool > 0) && (s.ground || !s.airDashed)) {
      s.dashWish = 0;
      startDash(s, keys, events);
    } else s.dashWish -= dt;
  }

  // CALL, with a voice: every head near you turns (the cast and the watchers hear the event)
  if (keys.call) { if (parts.voice) s.callWish = T.verbWish; else cannot('call'); }
  if (s.callWish > 0) {
    if (s.time - (s.callAt ?? -99) >= T.callCool) {
      s.callWish = 0;
      s.callAt = s.time;
      events.push({ type: 'call', x: s.x, y: s.y, z: s.z, r: T.callFar });
    } else s.callWish -= dt;
  }
  // GRAB, with arms, at a cable: you ride it (toys.js). Not with a load on you
  if (keys.grab) { if (parts.arms) s.grabWish = T.verbWish * 2; else cannot('grab'); }
  if (s.grabWish > 0 && !s.zip) {
    const ride = s.slow ? null : cableAt(s);
    if (ride) { s.grabWish = 0; endDash(s, T.maxSpeed); grabCable(s, ride, events); } else s.grabWish -= dt;
  }
  const hover = Boolean(parts.heart && keys.jumpHeld && !s.ground && !s.dash && s.vy < 0);
  if (hover !== Boolean(s.hover)) events.push({ type: 'hover', on: hover, x: s.x, y: s.y, z: s.z });
  s.hover = hover;
  if (s.dash) advance(s.dash, dt);
  return events;
}
