// WHO GIVES WAY, AND WHERE EVERYTHING GOES (docs/visual-comm/plan-b.md, 5.4 and 5.5). Pure: no page, no game. The window, the
// direction, what wants a place and how big it is, and the points from where() go in; boxes come out. So node can test it
// for every card at every size (test/place.test.js).
//
// A WANT is { id, w, h, side, strength, ... }. w, h in px: take them from sizes(). What else it may say:
//   side 'start' | 'end'  a column at your side of the glass, or at the island's (mirrored in Hebrew). y: where it would like
//                         its top; it slides down under what is there. foot: true: it stands on the bottom edge and slides up.
//                         swap: true: it may take the other side instead, and when neither has room, the free place nearest to
//                         its own (a talk's bubble goes beside your numbers)
//   side 'bottom'         the bottom middle. y: its top, or foot: the y of its lower edge. It slides up
//   side 'middle'         centred (sheets, a verdict, a notice). y: its top
//   side 'world'          it hangs on `ref` and is never mirrored. how: 'sign' (over the goal, or at the edge of the glass:
//                         edge: [w, h] is its size there), 'over' (a tag over a thing, the name field), 'bubble' (speech)
//   gap                   the room it keeps under what it slid below (else sizes().gap)
//   shapes: [[w, h]]      other sizes it would also take, tried in order after w, h
// The answer is { id: [x, y, w, h] | null }: null is no room now, so it waits. A box of the world also says which way its
// point or arrow goes: box.point is 'down', 'left' or 'right'.

// 5.5: the stronger takes its place first, the weaker steps aside, and when there is no room it waits. The corners (numbers,
// traits, map, body, Esc) stand still, and the gold sign (gold) gives way to nothing but them: a bubble looks for room
// beside them, and answers move up over Esc (J2, F1-8)
export const STRENGTH = { sheet: 10, numbers: 9.8, map: 9.7, gold: 9.5, panel: 9, answers: 9, bubble: 8, strip: 5, sign: 4, door: 3, rows: 2, name: 1 };

export const refKey = ref => (typeof ref === 'string' ? ref : JSON.stringify(ref)); // where() takes a word or a point

// 5.4: everything times u, letters never under 16 px. Where the column for 1280x720 is larger than that, it is a floor, for
// at that size the letters no longer shrink
export function sizes(W, H) {
  const u = Math.min(W / 1920, H / 1080, 1.5);
  const px = (v, min = 0) => Math.round(Math.max(min, v * u));
  const letter = v => Math.max(16, v * u);
  const left = Math.max(px(32), Math.round(W / 2 - 1100 * u)); // in a very wide window nothing stands farther than 1100u out
  return {
    W, H, u, px,
    L: letter(44), M: letter(28), S: letter(20), XL: letter(54), XXL: letter(64),
    left, right: W - left, top: px(28), foot: H - px(24), gap: px(8, 6),
    you: { x: .5, y: .565 }, raised: { x: .5, y: .42, far: 1.25, secs: .35 }, // where you stand, and in a long talk (5.4)
    numbers: { y: px(28), w: px(248, 180), two: px(360, 262), h: px(92, 62), gap: px(16, 11), cap: px(40, 28), capGap: px(12, 8) },
    traits: { y: px(132, 88), w: px(328, 236), head: px(44, 32), row: px(48, 33) },
    body: { w: px(160, 112), h: px(210, 146) },
    map: { y: px(28), d: px(200, 150) },
    rows: { y: px(28) + px(200, 150) + px(12, 8), w: px(320, 230), h: px(36, 26) },
    esc: { y: H - px(24) - px(44, 30), w: px(190, 140), h: px(44, 30) },
    panel: { y: H - px(192), h: px(92, 62), min: px(480, 330), max: px(1040, 700) },
    strip: { foot: H - px(208), w: px(1100, 734), h: px(180, 120) },
    bubble: { y: px(136, 91), under: Math.max(px(176, 118), px(132, 88) + px(44, 32)), w: px(618, 412), wide: px(680, 453), h: px(510, 350) }, // under: never on the folded traits
    other: { y: px(28, 19) }, // the same bubble on the other side
    answers: { y: H - px(342), w: px(800, 533), col: px(620, 496), colGap: px(16, 12), h: px(76, 51), two: px(100, 67), gap: px(14, 9), tight: px(6, 4) },
    under: { gap: px(10, 7), h: px(30, 20) }, // the line under the answers
    sign: {
      min: px(220, 150), max: px(420, 290), h: px(70, 47), point: px(24, 16),                                         // over the goal
      sideMin: px(276, 220), side: px(304, 220), sideH: px(92, 62), sidePoint: px(61, 41), edge: px(32, 21),          // at the edge
      lo: Math.round(H * 260 / 1080), hi: Math.round(H * 860 / 1080), above: px(110),                                // above: its point over the goal's middle
    },
    sheet: { w: px(1100, 760), y: px(90, 40) },
  };
}

const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
const touches = ([x, y, w, h], c) => Math.hypot(c.x - Math.max(x, Math.min(c.x, x + w)), c.y - Math.max(y, Math.min(c.y, y + h))) < c.r;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// how far a box is from a point: how long a tail would be
export const reach = ([x, y, w, h], p) => Math.hypot(p.x - clamp(p.x, x, x + w), p.y - clamp(p.y, y, y + h));

// size: [W, H]. points: { [refKey(ref)]: what where() said }. clear: circles that nothing weaker than the answers may
// cover [{ x, y, r }]: you, the face of who speaks, the ring at the goal. last: what place() answered before: a bubble
// holds still while it may. giant: the big island, where nothing fixed stands in the top middle. A want with covers: true
// is the end's whole glass, which lies over him too
export function place({ size: [W, H], dir = 'ltr', wants, points = {}, clear = [], last = {}, giant = false }) {
  const S = sizes(W, H), taken = [], out = {};
  const zone = giant ? [Math.round(W * .4), 0, Math.round(W * .2), Math.round(H / 4)] : null; // there stands the giant

  // what stands in the way of this box, as boxes
  const inWay = (box, want) => {
    const all = taken.filter(t => hit(box, t));
    if (want.how === 'sign' || (want.strength ?? 0) < STRENGTH.answers) for (const c of clear) if (touches(box, c)) all.push([c.x - c.r, c.y - c.r, 2 * c.r, 2 * c.r]);
    if (zone && !want.covers && hit(box, zone)) all.push(zone);
    return all;
  };
  const free = (box, want) => box[0] >= 0 && box[1] >= 0 && box[0] + box[2] <= W && box[1] + box[3] <= H && !inWay(box, want).length;
  // down (way 1) or up (way -1) until it is free, or null
  const slide = (box, want, way) => {
    let [x, y, w, h] = box;
    for (let i = 0; i < 60; i++) {
      if (y < 0 || y + h > H || x < 0 || x + w > W) return null;
      const stop = inWay([x, y, w, h], want);
      if (!stop.length) return [x, y, w, h];
      const gap = want.gap ?? S.gap;
      y = Math.round(way > 0 ? Math.max(...stop.map(r => r[1] + r[3])) + gap : Math.min(...stop.map(r => r[1])) - gap - h);
    }
    return null;
  };
  // the free place nearest to this one, looked for in rings around it
  const nearest = (box, want, lo = 0, hi = H) => {
    const [x, y, w, h] = box, step = Math.max(12, S.px(24));
    for (let r = 0; r <= Math.max(W, H); r += step) {
      const tries = r === 0 ? [[0, 0]] : [[0, -r], [0, r], [-r, 0], [r, 0], [-r, -r], [r, -r], [-r, r], [r, r], [-r, -r / 2], [r, -r / 2], [-r, r / 2], [r, r / 2], [-r / 2, -r], [r / 2, -r]];
      for (const [dx, dy] of tries) {
        const c = [Math.round(x + dx), Math.round(clamp(y + dy, lo, Math.max(lo, hi - h))), w, h];
        if (c[0] >= 0 && c[0] + w <= W && free(c, want)) return c;
      }
    }
    return null;
  };
  const shapes = want => [[want.w, want.h], ...(want.shapes ?? [])];
  const mirrored = (x, w) => (dir === 'rtl' ? W - x - w : x);
  const pointed = (box, point) => (box ? Object.assign(box, { point }) : null);

  const column = want => {
    const sides = want.swap ? [want.side, want.side === 'start' ? 'end' : 'start'] : [want.side];
    const at = (side, w, h) => [mirrored(side === 'start' ? S.left : S.right - w, w), want.foot ? S.foot - h : (side === want.side ? want.y : want.otherY ?? want.y) ?? S.top, w, h];
    for (const [w, h] of shapes(want)) {
      for (const side of sides) if (want.swap && free(at(side, w, h), want)) return at(side, w, h); // the other side before sliding
      for (const side of sides) {
        const box = slide(at(side, w, h), want, want.foot ? -1 : 1);
        if (box) return box;
      }
    }
    if (!want.swap) return null;
    const home = at(want.side, want.w, want.h); // between the corners, and at worst over a face: what is said is never lost
    return nearest(home, want, S.top) ?? nearest(home, { ...want, strength: STRENGTH.answers }, S.top); // (J2, F1-8)
  };
  // answers and gold panels step aside from Esc before they go up over you (J2, F1-8)
  const beside = (box, want) => {
    if ((want.strength ?? 0) < STRENGTH.answers) return null;
    const stop = inWay(box, want), [x, y, w, h] = box;
    if (!stop.length) return box;
    for (const to of [Math.min(...stop.map(r => r[0])) - S.gap - w, Math.max(...stop.map(r => r[0] + r[2])) + S.gap]) {
      if (Math.abs(to - x) <= W / 8 && free([to, y, w, h], want)) return [to, y, w, h];
    }
    return null;
  };
  const bottom = want => {
    for (const [w, h] of shapes(want)) {
      const y = want.foot !== undefined ? want.foot - h : want.y ?? S.foot - h;
      const home = [Math.round((W - w) / 2), Math.round(Math.min(y, S.foot - h)), w, h]; // never under the foot
      const box = beside(home, want) ?? slide(home, want, -1);
      if (box) return box;
    }
    return null;
  };
  const middle = want => {
    for (const [w, h] of shapes(want)) {
      const box = slide([Math.round((W - w) / 2), Math.round(want.y ?? (H - h) / 2), w, h], want, 1);
      if (box) return box;
    }
    return null;
  };

  // over the beam's foot; or, when the goal is not in the picture, at the edge of the glass where it is
  const sign = (want, p) => {
    if (p.out || p.ahead === false) {
      const [w, h] = want.edge ?? [want.w, want.h];
      const side = Math.cos(p.angle ?? 0) >= 0 ? 'right' : 'left'; // where it is, not how one reads: never mirrored
      const x = side === 'right' ? W - S.sign.edge - w : S.sign.edge, lo = S.sign.lo, hi = Math.max(S.sign.hi, lo + h);
      const y = Math.round(clamp(H / 2 + Math.sin(p.angle ?? 0) * H / 2 - h / 2, lo, hi - h));
      return pointed(nearest([x, y, w, h], want, lo, hi), side);
    }
    const { w, h } = want, tip = p.y - Math.max(S.sign.above, 2.1 * (p.r ?? 0));
    let x = Math.round(clamp(p.x - w / 2, S.sign.edge, W - S.sign.edge - w)), y = Math.round(clamp(tip - h, S.top, H - h));
    if (zone && hit([x, y, w, h], zone)) y = zone[1] + zone[3] + S.gap; // a sign that would fall on the giant goes under him
    return pointed(nearest([x, y, w, h], want), 'down');
  };
  const over = (want, p) => {
    if (p.out || p.ahead === false) return null;
    const { w, h } = want, r = p.r ?? 0, gap = want.gap ?? S.gap;
    const x = Math.round(clamp(p.x - w / 2, S.sign.edge, W - S.sign.edge - w));
    for (const y of [p.y - r - gap - h, p.y + r + gap]) {
      const box = [x, Math.round(clamp(y, 0, H - h)), w, h];
      if (free(box, want)) return pointed(box, 'down');
    }
    return null;
  };
  const bubble = (want, p) => {
    const { w, h } = want, r = p.r ?? 0, edge = S.left, lo = S.top, hi = H - S.px(24);
    if (p.out || p.ahead === false) { // at the edge where the speaker is; the bubble draws an arrow with the name
      const side = Math.cos(p.angle ?? 0) >= 0 ? 'right' : 'left';
      const y = Math.round(clamp(H / 2 + Math.sin(p.angle ?? 0) * H / 2 - h / 2, lo, hi - h));
      return pointed(nearest([side === 'right' ? W - edge - w : edge, y, w, h], want, lo, hi), side);
    }
    const was = last[want.id]; // holds still while it may: the tail does the moving
    if (was && was[2] === w && was[3] === h && free(was, want) && reach(was, p) <= 500 * S.u) return pointed([...was], 'down');
    const away = p.x >= W / 2 ? 1 : -1, up = p.y - r - S.px(60) - h, gap = r + S.px(40);
    const places = [
      [p.x - w / 2 + away * w * .3, up], [p.x - w / 2, up], [p.x - w / 2 - away * w * .3, up],
      [away > 0 ? p.x + gap : p.x - gap - w, p.y - h / 2 - r], [away > 0 ? p.x - gap - w : p.x + gap, p.y - h / 2 - r],
      [p.x - w / 2, p.y + r + S.px(60)],
    ].map(([x, y]) => [Math.round(clamp(x, edge, W - edge - w)), Math.round(clamp(y, lo, hi - h)), w, h]);
    return pointed(places.find(box => free(box, want)) ?? nearest(places[0], want, lo, hi), 'down');
  };
  const world = want => {
    const p = points[refKey(want.ref)];
    if (!p) return null;
    return (want.how === 'sign' ? sign : want.how === 'bubble' ? bubble : over)(want, p);
  };

  // under the end, which covers the whole glass, the corners do not stand: they wait, as all the rest does
  const end = wants.some(w => w.covers), rank = w => (w.covers ? STRENGTH.sheet : end && w.strength > STRENGTH.answers && w.strength < STRENGTH.sheet ? 0 : w.strength ?? 0);
  const order = wants.map((want, i) => ({ want, i })).sort((a, b) => rank(b.want) - rank(a.want) || a.i - b.i);
  for (const { want } of order) {
    let box = null;
    if (want.w > 0 && want.h > 0 && want.w <= W && want.h <= H) {
      box = want.side === 'world' ? world(want) : want.side === 'bottom' ? bottom(want) : want.side === 'middle' ? middle(want) : column(want);
    }
    out[want.id] = box;
    if (box) taken.push(box);
  }
  return out;
}
