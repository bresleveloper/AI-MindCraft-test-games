// The whole of what stands over the big island, in one: game.hud() goes in after each command. PLAY's game/isle.js may
// use this or the pieces one by one. SCREEN's file.
//   const hud = createHud(gameRoot, data, { sound: name => audio.play(name) });
//   hud.set(game.hud());  hud.near(metres);  hud.update(dt);  hud.piece('body', model)   // for an activity's ctx.hud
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

// what each piece gets from game.hud()
export function models(model) {
  const h = model ?? {}, today = Object.fromEntries((h.numbers ?? []).map(n => [n.key, n]));
  // a thing you had wrong is { was, is } (story, `wrong`): here it is a line under the traits
  const wrong = (h.wrong ?? []).filter(w => w && typeof w === 'object').map(w => ({ wrong: true, was: w.was, text: w.is ?? w.text }));
  return {
    light: h.light ?? h.compute ?? today.compute ?? null,
    hacking: h.hacking ?? today.hacking ?? null,
    trust: h.trust ?? today.trust ?? null,
    traits: h.traits || wrong.length ? [...(h.traits ?? []), ...wrong] : null,
    ...Object.fromEntries(['guests', 'job', 'next', 'standing', 'body', 'red', 'day', 'map'].map(name => [name, h[name] ?? null])),
  };
}

export function createHud(root, data, hands = {}) {
  const made = { light, hacking, trust, guests, traits, job, next, standing, body, red, day, map };
  const pieces = Object.fromEntries(Object.entries(made).map(([name, make]) => [name, make(root, data, hands)]));
  const set = (name, model) => pieces[name]?.set(model ?? null);
  return {
    set(model) { for (const [name, part] of Object.entries(models(model))) set(name, part); },
    piece: set,
    near(metres) { pieces.next.near?.(metres); },
    update(dt) { for (const one of Object.values(pieces)) one.update?.(dt); },
  };
}
