// Where things fall on the screen, for what must not lie on what: a name over a thing on another name, on the wisp or
// under a card or the panel. It knows no rule and has no word of its own.
import * as THREE from 'three';

const WISP = 1.15;   // m round its heart: the ball and its marks
const GAP = 6;       // px between a name and what it keeps off
const ROOM = 14;     // px more than that before a name that hid comes back, or it blinks
const HIGHEST = 0.2; // of the screen's height: a name that would have to step higher than this fades instead
const ASIDE = 0.6;   // of its own width: a name that would have to step further than this out from under a card fades

const v = new THREE.Vector3();

// { x, y } in px and `per`, the px a metre takes there; null behind the camera
export function project(at, camera) {
  v.copy(at).applyMatrix4(camera.matrixWorldInverse);
  const depth = -v.z;
  if (depth < camera.near) return null;
  v.applyMatrix4(camera.projectionMatrix);
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, per: innerHeight / (2 * depth * Math.tan((camera.fov * Math.PI) / 360)) };
}

const overlap = (a, b, by) => a.left < b.right + by && b.left < a.right + by && a.top < b.bottom + by && b.top < a.bottom + by;

export function createNames({ calm = false } = {}) {
  const kept = new WeakMap(); // sprite → how much of it shows, how far it has stepped up and aside, and where it hangs
  return {
    // names: [{ id, sprite }], placed afresh this frame by machines.js and props.js. Of two that would lie on each other
    // one stays: of the thing whose card is open (mine; a card may point at it), else of where to go next (aimed), else
    // the nearer. heart: the wisp. covers: the boxes in px of the card and the panel, which would cut a name in half.
    // hide: none of them shows, another screen is over the world
    tidy(names, { camera, heart, covers = [], mine, aimed, dt, hide = false }) {
      camera.updateMatrixWorld();
      const wisp = project(heart, camera), ease = calm ? 1 : 1 - Math.exp(-10 * dt);
      const up = [];
      for (const { id, sprite } of names) {
        const was = kept.get(sprite);
        if (was) sprite.center.x = was.home; // where it hangs when nothing pushes it
        const at = sprite.visible ? project(sprite.position, camera) : null;
        if (!at) { kept.delete(sprite); continue; }
        const wide = sprite.scale.x * at.per, high = sprite.scale.y * at.per;
        const left = at.x - sprite.center.x * wide, bottom = at.y + sprite.center.y * high;
        up.push({ id, sprite, per: at.per, box: { left, right: left + wide, top: bottom - high, bottom } });
      }
      const rank = id => (id === mine ? 2 : id === aimed ? 1 : 0);
      up.sort((a, b) => rank(b.id) - rank(a.id) || b.per - a.per);
      const taken = [];
      for (const { id, sprite, per, box } of up) {
        const was = kept.get(sprite);
        let shows = !hide, step = 0, side = 0; // px up, over the wisp; px aside, out from under a card
        let { left, right } = box;
        for (const cover of hide ? [] : [...covers, { left: -1e6, right: 0, top: -1e6, bottom: 1e6 }, { left: innerWidth, right: 1e6, top: -1e6, bottom: 1e6 }]) {
          if (!overlap({ ...box, left, right }, cover, 0)) continue;
          const [out] = [cover.left - GAP - right, cover.right + GAP - left]
            .filter(d => Math.abs(d) <= ASIDE * (box.right - box.left) && left + d >= 0 && right + d <= innerWidth)
            .sort((a, b) => Math.abs(a) - Math.abs(b));
          if (out === undefined) { shows = false; break; }
          side += out; left += out; right += out;
        }
        if (wisp && !hide) {
          const r = WISP * wisp.per + GAP, dx = wisp.x - Math.max(left, Math.min(right, wisp.x)), dy = wisp.y - Math.max(box.top, Math.min(box.bottom, wisp.y));
          if (Math.hypot(dx, dy) < 0.9 * r) step = box.bottom - (wisp.y - r); // a graze is no reason to jump
          if (step > HIGHEST * innerHeight) { shows = false; step = 0; }
        }
        const at = { left, right, top: box.top - step, bottom: box.bottom - step };
        if (shows && covers.some(cover => overlap(at, cover, 0))) shows = false; // stepped up into one
        if (shows && taken.some(t => overlap(at, t, was?.shows === false ? ROOM : GAP))) shows = false;
        if (shows) taken.push(at);
        const now = was ?? { part: Number(shows), lift: step / per, side: side / per, home: sprite.center.x };
        now.shows = shows;
        now.part += (Number(shows) - now.part) * (shows ? ease : 1);
        now.lift += (step / per - now.lift) * ease;
        now.side += (side / per - now.side) * (box.left < 0 || box.right > innerWidth ? 1 : ease);
        kept.set(sprite, now);
        sprite.position.y += now.lift;
        sprite.center.x = now.home - now.side / sprite.scale.x;
        sprite.material.opacity *= now.part;
        sprite.visible = sprite.material.opacity > 0.01;
      }
    },
  };
}
