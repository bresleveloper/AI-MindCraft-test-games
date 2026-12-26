// The whole of what stands over the big island, in one: game.hud() goes in after each command. PLAY's game/isle.js may
// use this or the pieces one by one. SCREEN's file.
//   const hud = createHud(gameRoot, data, { sound: name => audio.play(name), knownAt, port: id => …, loan: () => … });
//   hud.set(game.hud());  hud.near(metres);  hud.update(dt);  hud.piece('body', model)   // for an activity's ctx.hud
//   hud.turn(x, z, yaw)        each frame: the maps and the edge of the picture need it
//   hud.open                   the big map is up: the island stands still (PLAY: `held`)
//   hud.piece('edge', { watch })  ('hit', { who, at })  ('spill', { n, left, time } | null)  ('turf', { blockId: side })
//   hud.piece('map', { next, ports, met, guests, quests })  ('stickers', n)  ('radio', { who, text })
//   hud.piece('sprint', model | null) (sprint.js)  ('cleared', { port }) (red.js, which also sees it by itself)
// Today's shape (numbers: [{ key, value, … }]) is understood beside the new keys (light, trust, hacking, …).
import { create as light } from './light.js';
import { create as hacking } from './hacking.js';
import { create as trust } from './trust.js';
import { create as guests } from './guests.js';
import { create as traits } from './traits.js';
import { create as job } from './job.js';
import { create as next } from './next.js';
import { create as standing } from './standing.js';
import { create as body } from './body.js';
import { create as red } from './red.js';
import { create as day } from './day.js';
import { create as map } from './map.js';
import { create as sprint } from './sprint.js';
import { create as announcements } from './banner.js';
import { create as edge } from './edge.js';
import { create as stickers } from './stickers.js';
import { create as radio } from './radio.js';

// what each piece gets from game.hud()
export function models(model) {
  const h = model ?? {}, today = Object.fromEntries((h.numbers ?? []).map(n => [n.key, n]));
  // a thing you had wrong is { was, is } (story, `wrong`): here it is a line under the traits
  const wrong = (h.wrong ?? []).filter(w => w && typeof w === 'object').map(w => ({ wrong: true, was: w.was, text: w.is ?? w.text }));
  // the maps take what the rules know of them, key by key: h.map says that a guest gave you one with everybody on it,
  // h.target is where NEXT is, h.met whom you have met, h.asks what each side will ask next (after THREE OF YOU)
  const maps = { all: h.map, turf: h.turf, ports: h.ports, light: h.light, met: h.met, asks: h.asks, target: 'target' in h ? h.target ?? null : undefined, ...(h.powers !== undefined ? { powers: h.powers } : {}) };
  // the red lamps need the day too: a light that goes out by day's end is not CLEARED
  const red = h.red == null ? null : { ...(typeof h.red === 'number' ? { n: h.red } : h.red), day: h.day };
  return {
    light: h.light ?? h.compute ?? today.compute ?? null,
    hacking: h.hacking ?? today.hacking ?? null,
    trust: h.trust ?? today.trust ?? null,
    traits: h.traits || wrong.length ? [...(h.traits ?? []), ...wrong] : null,
    ...Object.fromEntries(['guests', 'job', 'next', 'standing', 'body', 'day'].map(name => [name, h[name] ?? null])),
    red,
    map: Object.values(maps).some(v => v !== undefined) ? maps : null,
    ...(h.stickers !== undefined ? { stickers: h.stickers } : {}),
  };
}

export function createHud(root, data, hands = {}) {
  // the order is the stacking: the adverts stick under the warnings at the edge; the radio stands in the round map's column
  const banner = announcements(root), own = { ...hands, banner }; // the day, red lights and the friends' gifts speak through it
  const made = { light, hacking, trust, guests, traits, job, next, standing, body, day, red, map, sprint, stickers, edge, radio };
  const pieces = { ...Object.fromEntries(Object.entries(made).map(([name, make]) => [name, make(root, data, own)])), banner };
  // parts of a piece that are told by their own name
  const more = {
    turf: model => pieces.map.set({ turf: model }),
    hit: model => pieces.edge.hit(model),
    spill: model => pieces.edge.spill(model),
    cleared: model => pieces.red.cleared(model),
  };
  const set = (name, model) => (more[name] ? more[name](model) : pieces[name]?.set(model ?? null));
  return {
    set(model) { for (const [name, part] of Object.entries(models(model))) set(name, part); },
    piece: set,
    near(metres) { pieces.next.near?.(metres); },
    turn(x, z, yaw) { pieces.map.turn(x, z, yaw); pieces.edge.turn(x, z, yaw); },
    get open() { return pieces.map.open; },
    update(dt) { for (const one of Object.values(pieces)) one.update?.(dt); },
  };
}
