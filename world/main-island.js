// The big island's part of the page (main.js loads it for the world 'island'): the land streamed round you, what stands
// on it, the places put up as you come near, and the game on it. LAND's and DRESS's views, PLAY's game/isle.js.
import { PLACES } from './isle/map.js';
import * as SAY from './isle/say.js';
import { ARRIVE } from './world/here.js';

export const PARTS = 15; // what is built below, for the loading bar
const BUILD = 260, DROP = 330, SLICE = 2; // a place is built within, put away beyond (m), in slices of so many ms

export const spots = () => ARRIVE.map(a => ({ id: a.id, x: a.x, z: a.z, r: a.r, out: 12 }));

export async function wire(g) {
  const { begin, stage, state, words, part, options, missing } = g;
  const nothing = () => {};
  const still = { update: nothing }; // a part of the picture that is not there

  const kit = await part('view/kit', 'loadKit', g.noKit(), stage);
  const sky = await part('view/sky', 'createSky', still, stage, kit, options);
  const sea = await part('view/sea', 'createSea', still, stage, kit, options);
  const grass = await part('isle/view/grass', 'createGrass', { chunk: nothing, update: nothing }, stage, kit, options);
  const noLand = { update: nothing, nearReady: () => true, handle: nothing, dark: nothing, ping: nothing, reveal: nothing, knownAt: () => 0, seen: () => null, see: nothing };
  const land = await part('isle/view/land', 'createBigLand', noLand, stage, { onChunk: (what, one) => grass.chunk(what, one) });
  land.prefetch?.(state.x, state.z); // the worker cuts the land under your feet while the rest is built
  const turf = await part('isle/view/turf', 'createTurf', { set: nothing, update: nothing }, stage);
  const beacons = await part('isle/view/beacons', 'createBeacons', { update: nothing }, stage); // the holders' signs, high up
  const props = await part('isle/view/props', 'createProps', still, stage, kit);
  const marks = await part('isle/view/marks', 'createMarks', {}, stage, kit); // the landmarks; marks.door lifts
  const sheet = await part('isle/view/window', 'createWindow', still, stage, kit);
  const giant = await part('isle/view/giant', 'createGiant', { set: nothing, update: nothing }, stage, kit);
  const trails = await part('isle/view/trails', 'createTrails', still, stage, kit);
  const cast = await part('cast/cast', 'createCast', g.noCast(), stage, kit);
  const agent = await part('view/agent', 'createAgent', g.noAgent(), stage, kit, options);
  // what ping, dash, bounce and "cannot" look and sound like; it draws itself (view/effects.js)
  const effects = await part('view/effects', 'createEffects', { on: nothing }, stage, kit, { sound: (name, more) => g.audio.play(name, more) });
  const play = await part('game/isle', 'createIsle', null, { ...g, kit, cast, agent, land, turf, effects, window: sheet, giant, trails, door: marks.door });

  // ---- the places: built as you come near, a piece at a time, and put away far behind (architecture.md, section 5) ----
  const builders = {}, standing = new Map(); // id → build(); id → its view
  let raising = null;                        // { id, steps }: the one that is being built
  if (!begin.without.has('places')) for (const id of Object.keys(PLACES)) {
    try { builders[id] = (await import(`./isle/view/places/${id}.js`)).build; } catch (e) {
      missing.push(`isle/view/places/${id}`);
      console.error(`isle/view/places/${id}.js: ${e?.stack ?? e}`);
    }
  }
  const far = (id, x, z) => Math.hypot(PLACES[id][0] - x, PLACES[id][1] - z);
  function places(x, z) { // → whether one is being built
    for (const [id, view] of standing) if (far(id, x, z) > DROP) { view.dispose?.(); standing.delete(id); }
    if (!raising) {
      const [id] = Object.keys(builders).filter(one => !standing.has(one) && far(one, x, z) < BUILD).sort((a, b) => far(a, x, z) - far(b, x, z));
      if (!id) return false;
      raising = { id };
    }
    const until = performance.now() + SLICE;
    try {
      raising.steps ??= builders[raising.id]({ stage, kit, cast, at: PLACES[raising.id], say: SAY });
      let step = raising.steps.next();
      while (!step.done && performance.now() < until) step = raising.steps.next();
      if (step.done) { standing.set(raising.id, step.value ?? {}); raising = null; }
    } catch (e) { // one that throws is left out, and named
      missing.push(`isle/view/places/${raising.id}`);
      console.error(`isle/view/places/${raising.id}.js: ${e?.stack ?? e}`);
      delete builders[raising.id];
      raising = null;
    }
    return true;
  }

  function handle(e) {
    play?.handle(e);
    land.handle?.(e); // a ping runs over the land and colours it
    cast.hear?.(e);   // bodies start and look where a ping came from
    effects.on(e, state);
    for (const view of standing.values()) view.handle?.(e);
    if (!g.walked(e, agent) && e.type === 'reach') words.place(e.id, e.name); // first arrival shows the name
  }

  return {
    kit, agent, handle,
    get play() { return play; },
    home: sure => (play?.home ? play.home(sure) : g.warp('start')), // R; sure: from the menu, which has asked already
    hooks: { land, cast, standing, turf },
    target: () => play?.target ?? PLACES.door, // the tick on your ground ring
    draw(drawn, dt) {
      land.update(drawn.x, drawn.z);
      grass.update(drawn);
      turf.update(drawn, dt);
      beacons.update(drawn, dt);
      props.update(drawn.x, drawn.z);
      for (const one of [sheet, giant, trails, sky, sea]) one.update?.(drawn, dt);
      places(drawn.x, drawn.z);
      for (const view of standing.values()) view.update?.(drawn, dt);
      cast.update(stage.eye, dt);
    },
    after(drawn, dt) { play?.update(drawn, dt); },
    // behind the loading picture: the land under your feet and the places beside you, before the first picture
    async ready() {
      const until = performance.now() + 15000;
      do { land.update(state.x, state.z); await new Promise(done => setTimeout(done, 15)); } while (!land.nearReady() && performance.now() < until);
      while (places(state.x, state.z) && performance.now() < until);
    },
  };
}
