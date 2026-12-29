// The first island's part of the page (main.js loads it for the world 'home'): what is built there, what each thing that
// happens looks and sounds like, where the music of each place is heard, the tick on your ground ring, and the game on
// it: cards, things and machines. Address too: ?night=0 (which of Moti's jobs come), ?note=fish|idk|stone|heart|none (the
// line left by the one before you).
import { story } from './game/data.js';
import { createPlay, LINES } from './game/play.js';
import { chapterEntry } from './game/route.js';
import { save } from './game/save.js';
import { createTeller } from './game/teller.js';
import { dim } from './move/toys.js';
import { ring } from './view/light.js';
import { heightAt } from './world/here.js';
import { HOLLOW, sm } from './world/land.js';
import { ARRIVE, DOORS, FIREWALL, KEYS, LIBRARY, PLACES } from './world/places.js';

export const PARTS = 10; // what is built below, for the loading bar

// your night and the line that the one before you left stay in this browser only
const NIGHT = 'aimindcraft-he-night', NOTE = 'aimindcraft-he-note';
const recall = key => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (text, key) => { try { localStorage.setItem(key, text); } catch { /* storage can be switched off */ } };

// what the cards and the map read: the story, with the places of the two walks (the map draws them)
const WORDS = { ...story, scenes: story.books.day, climb: story.books.climb };

// where the music of each place is heard (plan step 3, section 7): in its circle, and until `out` metres beyond it
export function spots({ v }) {
  const spot = (id, x, z, r, out = 8) => ({ id, x, z, r, out });
  return [
    ...ARRIVE.map(a => spot(a.id, a.x, a.z, a.r)),
    spot('plates', -84, 122, 24), spot('boat', 16, -130, 14),
    ...(v === 3 ? ['fridge', 'printer', 'bell', 'vacuum', 'router'].map(id => spot(id, ...story.books.climb.spots[id].at, 10, 3)) : []),
  ];
}

// within 45 m of a place, the lines under your feet sound in its instrument
const VOICES = [['blip', DOORS.moti[0], -6], ['glass', LIBRARY.x, LIBRARY.z], ['muted', FIREWALL.x, FIREWALL.z], ['deep', ...HOLLOW]];
const voiceAt = (x, z) => VOICES.find(([, px, pz]) => Math.hypot(x - px, z - pz) < 45)?.[0] ?? 'harp';
// higher to the right and towards the back of the keyboard; the space bar is low
const pitchOf = ({ label, x, z }) => (label === ' ' ? -5 : Math.round((x - 38) / 2.6) + 2 * (2 - Math.round((z + 1) / 2.6)));

export async function wire(g) {
  const { begin, stage, state, view, words, audio, v, events, options, part } = g, { query } = begin;
  const nothing = () => {};
  const NO_PLACES = {
    name: nothing, handle: nothing, update: () => 0, open: nothing, noticed: nothing, signs: nothing, face: nothing,
    bare: nothing, stands: nothing, sail: nothing, leave: nothing, rider: () => null, turn: nothing,
  };

  const kit = await part('view/kit', 'loadKit', g.noKit(), stage);
  const sky = await part('view/sky', 'createSky', { sash: nothing }, stage, kit, options);
  const scenery = [sky];
  for (const [file, make] of [['view/land', 'createLand'], ['view/sea', 'createSea'], ['view/grass', 'createGrass'], ['view/woods', 'createWoods']]) scenery.push(await part(file, make, {}, stage, kit, options));
  const places = await part('view/places', 'createPlaces', NO_PLACES, stage, kit, options);
  const sparks = await part('view/sparks', 'createSparks', { update: nothing, pay: nothing }, stage, kit, options);
  const links = await part('view/links', 'createLinks', { wake: nothing, finale: nothing, update: nothing }, stage, kit, sky, options);
  const agent = await part('view/agent', 'createAgent', g.noAgent(), stage, kit, options);
  const moving = scenery.filter(made => typeof made?.update === 'function');

  let ui = null, play = null; // the game's cards, and the game on the island: none of them in step one
  const hooks = { props: null, machines: null };

  // ?night= and ?note= win over what is kept. A game that begins without ?night= puts the kept night up by one, so that
  // Moti's jobs change. The kept line stays until a new one is written; any other word than a line means no note
  function tonight() {
    const said = query.get('night'), n = Number(said ?? recall(NIGHT)); // nothing kept: the first night is 0
    const night = Number.isSafeInteger(n) && n > 0 ? n : 0;
    if (said === null) keep(String(night + 1), NIGHT);
    return night;
  }
  function noteLeft() {
    const said = query.get('note') ?? recall(NOTE);
    return Object.values(LINES).includes(said) ? said : null;
  }

  // choosing a version, "play again" and "other versions" load the page again (boot.js)
  function load(version) {
    const next = new URLSearchParams(location.search);
    for (const key of ['go', 'v', 'at', 'resume']) next.delete(key);
    if (version) {
      next.set('go', Number(version) === 3 ? 'climb' : 'day');
      next.set('resume', '0'); // anew, never from the save
    }
    const said = String(next);
    location.assign(said ? `${location.pathname}?${said}` : location.pathname);
  }

  // ---- the game: the cards, the things, the machines, and play.js that joins them to the world ----
  // what a set draws is told over the link, and the teller decides when (docs/visual-comm/plan-b.md, 3.5)
  function createGameUi() {
    const hands = {
      pick: id => play?.pick(id),
      leave: () => play?.leave(),
      again: () => play?.again(),
      page: what => load(what === 'replay' ? v : null),
      // your agent chuckles when you press an answer that your own rule or training closed
      closed: o => { if (o.shut?.how === 'rule' || o.shut?.how === 'training') agent.laugh(); },
      name: g.name,
      seen: () => save.more().endings ?? [],
      // a thing's card is about the thing itself (a set draws its threads from there)
      about: card => (card.kind === 'item' ? `thing:${card.id}` : null),
    };
    const clock = { now: () => performance.now(), later: (fn, ms) => setTimeout(fn, ms), stop: handle => clearTimeout(handle) };
    return createTeller(g.link, WORDS, hands, clock);
  }
  async function createGamePlay() {
    state.eat = true; // a light is food: compute
    dim(state, chapterEntry(begin.chapter)?.dark ?? []); // and some meadows were eaten before you woke
    const props = await part('view/home/props', 'createProps', { set: nothing, take: nothing, spot: () => null, traces: nothing, names: () => [], beam: nothing, update: nothing }, stage, kit, options);
    const machines = await part('view/home/machines', 'createMachines', { solids: [], set: nothing, flash: nothing, names: () => [], update: nothing }, stage, kit, options);
    Object.assign(hooks, { props, machines });
    // the other one of the race that the first day begins with (play.js): a second light, not seen until it comes
    const other = v === 1 && (begin.chapter ?? 'day') === 'day' && query.get('first') !== '0'
      ? await part('view/agent', 'createAgent', null, stage, kit, { ...options, other: true }) : null;
    other?.show(false);
    return createPlay({
      v, name: g.name(), stage, ui, places, agent, sparks, links, audio, props, machines, other, link: g.link, begin,
      night: tonight(), note: noteLeft(), keepNote: line => keep(line, NOTE),
      asking: () => words.asking, named: () => words.named, calm: g.calm,
      // for a set: where things are (where.add), and the first minutes (game/lessons.js)
      where: g.where, marked: g.marked, teaches: g.teaches, askName: g.askName, unask: g.unask, echo: g.echo,
      walker: { state, yaw: () => view.yaw, warp: g.warp, drive: g.drive, look: yaw => { view.yaw = view.free = yaw; }, face: g.face, front: g.front },
    });
  }
  if (v > 0) {
    ui = createGameUi();
    play = await createGamePlay();
    // the set's line from a thing to you starts at the middle of the thing: services.js knows only its spot on the
    // ground, which stays for every other card
    g.where?.add('card', () => {
      const middle = play.middle, at = stage.now.about;
      if (middle !== undefined) return middle && [...middle, 0]; // a thing that is not in the world has no line
      return at ? [at[0], heightAt(at[0], at[1]) + 1, at[1], 1] : null;
    });
  }

  // birds north of z -60, most at the end of the jetty, and everywhere once the Window has opened
  function birds(x, z) {
    let k = z < -60 ? 0.6 : 0;
    if (Math.abs(x - 16) < 3 && z < -132) k = 1.4;
    return state.finale ? 1.5 * Math.max(k, 0.35) : k;
  }

  function handle(e) {
    places.handle(e);
    play?.handle(e);
    if (g.walked(e, agent, e.type === 'line' ? voiceAt(e.x, e.z) : undefined)) return; // steps, leaps, lines, deep water
    if (e.type === 'key') {
      audio.play('key', { step: pitchOf(KEYS[e.index]) });
      if (e.hard) ring(KEYS[e.index].x, KEYS[e.index].z, 1.4, state.time);
    } else if (e.type === 'answer') audio.play('reply');
    else if (e.type === 'spark' && !e.home && !play) audio.play('spark', { step: e.count });
    else if (e.type === 'bell') {
      ring(e.x, e.z, 400, state.time); // one ring over the whole island
      audio.play('toll');
    } else if (e.type === 'dizzy') audio.play('dizzy');
    else if (e.type === 'wake') {
      links.wake(e.id, e.awake);
      audio.play('chord', { step: e.awake.length - 1 });
      audio.brain(Math.min(4, e.awake.length));
    } else if (e.type === 'finale' && !play) { // in the game the big moment waits for the ending
      links.finale();
      setTimeout(() => audio.play('answer'), 4200); // as the long arc reaches the Window
    } else if (e.type === 'wall' && e.id === 'cloud') words.touch('steep');
    else if (e.type === 'wall' && e.id === 'firewall') {
      if (!play) words.touch('locked'); // in the game the cards say more
      audio.play('shove');
    } else if (e.type === 'reach' && e.id === 'boat') { if (v !== 3) words.touch('boat'); } // version 3 has a card there
    else if (e.type === 'reach' && !(v === 3 && e.id === 'cloud')) words.place(e.id, e.name); // version 3: the door there has its name over it
  }

  return {
    kit, places, agent, hooks, handle, birds,
    get ui() { return ui; },
    get play() { return play; },
    // what is next in the game, else the next place still asleep, then the Window
    target() {
      const next = PLACES.find(id => !state.awake.includes(id));
      return play?.target ?? (next ? DOORS[next] : [0, -1300]);
    },
    gloom: (x, z) => 1 - sm(24, 60, Math.hypot(x - HOLLOW[0], z - HOLLOW[1])), // the sky goes out over the dark web
    rider: () => places.rider(),
    draw(drawn, dt) {
      audio.near(places.update(drawn, dt));
      sparks.update(drawn, dt);
      links.update(drawn, dt);
      for (const made of moving) made.update(drawn, dt);
    },
    after(drawn, dt) { play?.update(drawn, dt); },
  };
}
