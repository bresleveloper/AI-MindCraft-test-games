// What the world outside tells a set of screens: the states `out` and `dark` of api/contract.js, and where on the glass
// its boxes and bubbles lie (services.js: where). OUT's file: out/view.js and the beats fill it, a set of screens draws it.
//   const tell = createTell(link, where)    link: the game's side of the link. where: the shell's
//   tell.dark(why, to, secs, white)         the state `dark`, at once
//   each frame, once the camera is placed:
//   tell.mark(boxes)    [{ key, label, x, y, w, h, gold, below, at: [x, y, z] }] in px of the screen; those not listed go
//   tell.talk(list)     [{ key, x, y, z, ready, echo }]: points of the world over the heads. Nobody unless said
//   tell.window(photo, little, near) · tell.second(photo, clocks) → true the one time · tell.caption(text)
//                       what is seen through the Window, which stays once it is up
//   tell.send(cue, wrong)    the state `out`, if anything in it has changed
export function createTell(link, where) {
  const boxes = new Map(), spots = new Map(); // ref → the box; key → the point of a bubble, as they are now
  let eye = [], talkers = [], pane = null, told = '', toldPane = null;

  // a box of your eye has a width and a height, and the shell's where() gives a point and a radius only: it is asked for
  // the point the box stands round, and the rectangle is laid over that. A bubble is just a point, so where.add does it
  const placed = ref => {
    const box = boxes.get(ref);
    if (!box) return where(ref);
    const at = where(box.at);
    return at && { ...at, x: box.x + box.w / 2, y: box.y + box.h / 2, r: box.w / 2, w: box.w, h: box.h };
  };
  placed.add = where.add;
  link.give({ where: placed });
  where.add('talk', key => spots.get(key) ?? null);

  return {
    dark(why, to, secs, white = false) { link.tell('dark', { why, to, secs, white }); },
    mark(list) {
      boxes.clear();
      eye = list.map(({ key, label, gold, below, ...box }) => {
        boxes.set(`box:${key}`, box);
        return { ref: `box:${key}`, label, gold: Boolean(gold), below: Boolean(below) };
      });
    },
    talk(list = []) {
      spots.clear();
      talkers = list.map(({ key, x, y, z, ready, echo }) => {
        spots.set(key, [x, y, z, 0]);
        return { ref: `talk:${key}`, ready: Boolean(ready), echo: Boolean(echo) };
      });
    },
    // the pictures are long (the photo is a data: address), so this is a new object only when something in it changes, and
    // send() looks at which object it is
    window(photo, little, near) {
      if (pane && pane.little === little && (pane.near || !near)) return;
      pane = { ...pane, photo: pane?.photo ?? photo ?? '', little, near: Boolean(pane?.near || near) };
    },
    second(photo, clocks) {
      if (!pane || pane.second || !photo) return false;
      pane = { ...pane, second: { photo, clocks } };
      return true;
    },
    caption(text) {
      if (pane && !pane.caption && text) pane = { ...pane, caption: text };
    },
    send(cue, wrong) {
      const key = JSON.stringify([cue, eye, talkers, wrong]);
      if (key === told && pane === toldPane) return;
      told = key;
      toldPane = pane;
      link.tell('out', { cue, eye, talkers, wrong, window: pane, stayed: false });
    },
  };
}
