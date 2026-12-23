// ?shot=1 to 12: the cameras and trails of the look test (research/look-test/look.js), with time frozen.
import { ring, trail } from './view/light.js';
import { heightAt, mix } from './world/land.js';
import { JETTY, LIBRARY } from './world/places.js';

export const NOW = 100;
const D2R = Math.PI / 180;

// paint a walked line from a to b, passed between times t0 and t1
function walked(a, b, t0, t1) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let s = 0; s <= length; s += 0.7) {
    const t = s / length;
    trail.paint(mix(a[0], b[0], t) + Math.sin(s * 0.09) * 3, mix(a[1], b[1], t) + Math.sin(s * 0.13) * 2, 2.6, 255 - (NOW - mix(t0, t1, t)));
  }
}

// feet, then camera: [yaw, pitch in degrees, distance]
const SHOTS = {
  1: { at: [0, 84], cam: [0, 9, 8] },
  2: { at: [2, 34], cam: [0.25, 13, 8], run: [0.5, -12], paths: [[[0, 84], [2, 34], NOW - 6, NOW]], rings: [[2, 34, NOW - 0.45, 16]] },
  3: { at: [-36, -84], cam: [Math.PI + 0.35, 12, 9], paths: [[[0, 84], [4, 26], 40, 48], [[4, 26], [40, 6], 48, 56], [[40, 6], [14, -70], 60, 80], [[14, -70], [-40, -86], 80, 90]] },
  4: { at: [12, 141], cam: [Math.PI, 10, 8], paths: [[[12, 104], [12, 141], NOW - 5, NOW]], rings: [[12, 141, NOW - 0.5, 12]] },
  5: { at: [-66, -47], up: LIBRARY.top, cam: [-2.25, 17, 9], floor: 34.6, paths: [[[0, 84], [4, 26], 20, 28], [[4, 26], [40, 6], 28, 36], [[40, 6], [-40, -30], 40, 52], [[-40, -30], [-60, -60], 52, 55]] },
  6: { at: [50, 5.5], up: 4.9, cam: [0, 9, 8] },
  7: { at: [-68, 40], cam: [Math.PI / 2 - 0.12, 9, 8] },
  8: { at: [16, -124], up: JETTY.top, cam: [0.12, 9, 8], paths: [[[16, -80], [16, -128], NOW - 8, NOW]] },
  9: { at: [80, -11], cam: [-1.04, 1, 9], paths: [[[40, 20], [80, -11], NOW - 6, NOW]] },
  10: { at: [-61, 95], cam: [2.44, 8, 8], paths: [[[-40, 74], [-61, 95], NOW - 4, NOW]] },
  11: { at: [0, 84], cam: [0.5, 5, 4.2], aim: 1.3 }, // the wisp close up, at rest
  12: { at: [4, 16], cam: [-0.1, 7, 6], aim: 1.5, run: [11, -1.5, 1.2], paths: [[[-30, 20], [4, 16], NOW - 4, NOW]] }, // on the move
};

export function pose(n) {
  const shot = SHOTS[n] ?? SHOTS[1];
  const [x, z] = shot.at, y = shot.up ?? heightAt(x, z);
  const [yaw, pitch, dist] = shot.cam;
  for (const p of shot.paths ?? []) walked(...p);
  if ([2, 3, 5].includes(n)) trail.paint(0, 84, 4, 255 - (NOW - 30));
  for (const [rx, rz, start, size] of shot.rings ?? []) ring(rx, rz, size, start);
  const aim = y + (shot.aim ?? 2.4), c = Math.cos(pitch * D2R);
  const cx = x + Math.sin(yaw) * c * dist, cz = z + Math.cos(yaw) * c * dist;
  const cy = Math.max(aim + Math.sin(pitch * D2R) * dist, heightAt(cx, cz) + 0.6, shot.floor ?? -Infinity);
  return { x, y, z, heading: yaw, run: shot.run, camera: { x: cx, y: cy, z: cz, tx: x, ty: aim, tz: z, fov: 58 } };
}
