// The names over things: from game/screen.js (docs/visual-comm/plan-b.md, packet A4) for the linked worlds, which
// take their names from here (A5, A6). The old file goes in A9.
// Where things fall on the screen, for what must not lie on what: a name over a thing on another name, on the wisp or
// under a card or the panel. And the names themselves: page elements in #tags, behind objects with the fields of a
// sprite (position, center, scale, material.opacity, visible), which this and play.js write to. It knows no rule and has
// no word of its own.
const WISP = 1.15;   // m round its heart: the ball and its marks
const GAP = 6;       // px between a name and what it keeps off
const ROOM = 14;     // px more than that before a name that hid comes back, or it blinks
const HIGHEST = .2;  // of the screen's height: a name that would have to step higher than this fades instead
const ASIDE = .6;    // of its own width: a name that would have to step further than this out from under a card fades
const FADE = [48, 58]; // m from the eye: between these a name over a thing fades out

// { x, y } in px and `per`, the px a metre takes there; null behind the camera
export const project = (at, stage) => stage.project(at);

const overlap = (a, b, by) => a.left < b.right + by && b.left < a.right + by && a.top < b.bottom + by && b.top < a.bottom + by;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let layout = 0; // counts the changes of the window: a name's size in px is asked anew after each
globalThis.addEventListener?.('resize', () => layout++);

// a name as a page element. center: the point of it that stands at `position`, as shares from its left and its bottom
export function createTag(words, kind = '') {
  const element = document.createElement('div');
  element.className = `tag ${kind}`.trim();
  element.dir = 'auto'; // a name in Hebrew reads from the right, a Latin one from the left
  element.textContent = words; // with the isolates round a name: a page reads them, and Hebrew needs them
  document.getElementById('tags').append(element);
  let visible = false, opacity = 1, unplaced = true; // never placed, or behind the camera
  let wide = 0, high = 0, measured = -1, shown = null, moved = null;
  function show() {
    const on = visible && opacity > .01 && !unplaced, want = on ? opacity.toFixed(3) : '';
    if (want === shown) return;
    shown = want;
    element.style.visibility = on ? '' : 'hidden';
    element.style.opacity = want;
  }
  function measure() {
    if (wide && measured === layout) return;
    wide = element.offsetWidth;
    high = element.offsetHeight;
    measured = layout;
  }
  const sprite = {
    element,
    position: { x: 0, y: 0, z: 0 },
    center: { x: .5, y: 0 },
    scale: { x: 1, y: 1 },
    material: { get opacity() { return opacity; }, set opacity(v) { opacity = v; show(); } },
    get visible() { return visible; },
    set visible(v) { visible = v; show(); },
    // its size as a thing in the world: what it is in px, at the distance where a metre takes `per` px
    size(per) {
      measure();
      sprite.scale.x = wide / per;
      sprite.scale.y = high / per;
    },
    say(next) {
      const text = String(next);
      if (element.textContent === text) return;
      element.textContent = text;
      wide = 0;
    },
    place(stage) {
      const at = stage.project(sprite.position);
      unplaced = !at;
      if (at) {
        measure();
        const to = `translate(${(at.x - sprite.center.x * wide).toFixed(1)}px, ${(at.y - (1 - sprite.center.y) * high).toFixed(1)}px)`;
        if (to !== moved) element.style.transform = moved = to;
      }
      show();
    },
    dispose: () => element.remove(),
  };
  show();
  return sprite;
}

// hangs a name at a point of the world: how much of it shows (0 to 1), and less of it from far off
export function hang(sprite, stage, x, y, z, shows) {
  Object.assign(sprite.position, { x, y, z });
  sprite.center.x = .5;
  const at = stage.project(sprite.position), e = stage.eye;
  if (at) sprite.size(at.per);
  sprite.material.opacity = shows * (1 - sm(...FADE, Math.hypot(x - e.x, y - e.y, z - e.z)));
  sprite.visible = sprite.material.opacity > .01;
}

export function createNames({ calm = false } = {}) {
  const kept = new WeakMap(); // sprite → how much of it shows, how far it has stepped up and aside, and where it hangs
  return {
    // names: [{ id, sprite }], placed afresh this frame by machines.js and props.js. Of two that would lie on each other
    // one stays: of the thing whose card is open (mine; a card may point at it), else of where to go next (aimed), else
    // the nearer. heart: the wisp. covers: the boxes in px of the card and the panel, which would cut a name in half.
    // hide: none of them shows, another screen is over the world
    tidy(names, { stage, heart, covers = [], mine, aimed, dt, hide = false }) {
      const wisp = stage.project(heart), ease = calm ? 1 : 1 - Math.exp(-10 * dt);
      const up = [];
      for (const { id, sprite } of names) {
        const was = kept.get(sprite);
        if (was) sprite.center.x = was.home; // where it hangs when nothing pushes it
        const at = sprite.visible ? stage.project(sprite.position) : null;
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
          if (Math.hypot(dx, dy) < .9 * r) step = box.bottom - (wisp.y - r); // a graze is no reason to jump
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
        sprite.visible = sprite.material.opacity > .01;
      }
      for (const { sprite } of names) sprite.place?.(stage);
    },
  };
}
