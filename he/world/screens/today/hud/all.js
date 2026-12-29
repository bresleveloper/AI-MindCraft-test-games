// The whole of what stands over the big island, in one, as today's set draws it. From game/hud/all.js with its inputs
// changed: what came as a call comes as a state or a moment of the link, and a press goes out as an intent. index.js
// loads it when the big island's first state comes. SCREEN's file.
//   create(root, link, { dir, calm, store, words }) → { frame(t, dt), size(w, h), end() }
// States heard: hud, job (an activity's panel), map, body, watch, spill, stickers, sprint, card. Moments: radio, hit,
// cleared. Services asked: you, where('goal'), chart('isle'), known, sound. Intents sent: port, loan, pause (the big map:
// the island and the teller's times wait while it is open).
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

// what each piece gets from the hud model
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

// the pieces' own boxes on the page: taken away at the end
const MINE = ['.isle-top', '.you', '.imap', '.atlas', '.hud-banner', '.hud-sprint', '.edgew', '.spill', '.stickers', '.radio', '.hud-flash', '.hud-cleared']
  .map(one => `:scope > ${one}`).join(', ');

export function create(root, link, options = {}) {
  const words = options.words ?? {};
  // what the pieces took from the story's data comes in the words
  const data = { ui: words.ui, parts: words.parts, factions: words.factions, books: { island: { guests: words.guests ?? [] } } };
  const sheeted = () => root.classList.contains('sheeted'); // your own menu or log is up
  const hands = {
    sound: (name, more) => link.sound(name, more),
    store: options.store,
    chart: () => link.chart('isle'),
    knownAt: (x, z) => link.known(x, z) ?? 1,
    port: id => link.send('port', { id }),
    loan: () => link.send('loan'),
    pause: on => link.send('pause', { on, why: 'map' }),
    reading: () => Boolean(link.now('card') || link.now('over')) || sheeted(),
    closed: () => ['card', 'ask', 'title', 'over', 'warning', 'curtain'].some(name => link.now(name)) || sheeted(),
  };
  // the order is the stacking: the adverts stick under the warnings at the edge; the radio stands in the round map's column
  const banner = announcements(root), own = { ...hands, banner }; // the day, red lights and the friends' gifts speak through it
  const made = { light, hacking, trust, guests, traits, job, next, standing, body, day, red, map, sprint, stickers, edge, radio };
  const pieces = { ...Object.fromEntries(Object.entries(made).map(([name, make]) => [name, make(root, data, own)])), banner };

  let hud = null, panel = null, figure = null, chartPart = null; // the states hud, job, body and map as they last came
  const jobNow = () => panel ?? hud?.job ?? null;               // an activity's panel wins over the job's own line
  const bodyNow = () => figure ?? hud?.body ?? null;
  const set = (name, model) => pieces[name].set(model ?? null);
  function hudCame(model) {
    hud = model;
    const parts = models(model);
    parts.job = jobNow();
    parts.body = bodyNow();
    if (parts.map) parts.map = { ...parts.map, all: parts.map.all === undefined && !chartPart ? undefined : Boolean(parts.map.all || chartPart?.all) };
    for (const [name, part] of Object.entries(parts)) set(name, part);
    // the card of who stayed stands round the window: your numbers would lie on its words
    cardCame(link.now('card'));
  }
  function cardCame(card) {
    const top = root.querySelector(':scope > .isle-top');
    if (top) top.style.display = card?.end?.id === 'stayed' ? 'none' : '';
  }

  let stuck = false; // the state `stickers` has said a number
  const offs = [
    link.on('hud', hudCame),
    link.on('job', model => { panel = model; set('job', jobNow()); }),
    link.on('body', model => { figure = model; set('body', bodyNow()); }),
    link.on('map', part => {
      chartPart = part;
      if (part) pieces.map.set({ ...part, all: Boolean(part.all || hud?.map) });
    }),
    link.on('watch', watch => pieces.edge.set({ watch: watch ?? [] })),
    link.on('spill', model => pieces.edge.spill(model)),
    link.on('stickers', n => {
      if (n !== null || stuck) pieces.stickers.set(n ?? 0);
      stuck = n !== null;
    }),
    link.on('sprint', model => set('sprint', model)),
    link.on('card', cardCame),
    link.on('radio', model => pieces.radio.set(model)),
    link.on('hit', model => pieces.edge.hit(model)),
    link.on('cleared', model => pieces.red.cleared(model)),
  ];

  // how far NEXT is: as the game says it, else as far as the goal is (over the ground), else as the crow flies
  let far = null;
  function distance(me) {
    if (!hud?.next) return null;
    if (hud.next.far !== undefined) return hud.next.far;
    const goal = link.where('goal');
    if (goal?.metres > 0) return goal.metres;
    return hud.target && me ? Math.hypot(hud.target[0] - me.x, hud.target[1] - me.z) : null;
  }

  return {
    frame(t, dt) {
      const me = link.you();
      if (me) { pieces.map.turn(me.x, me.z, me.yaw); pieces.edge.turn(me.x, me.z, me.yaw); }
      const m = distance(me);
      if (m === null || far === null ? m !== far : Math.abs(m - far) >= 1) { far = m; pieces.next.near(m); }
      for (const one of Object.values(pieces)) one.update?.(dt);
    },
    size() { pieces.edge.resize(); pieces.map.resize(); },
    end() {
      for (const off of offs) off();
      pieces.map.end();
      for (const node of root.querySelectorAll(MINE)) node.remove();
    },
  };
}
