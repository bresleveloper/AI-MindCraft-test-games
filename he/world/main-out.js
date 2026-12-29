// The part of the page for the world outside (main.js loads it for the world 'out'): the three sets, the people, the ten
// beats. OUT's view (out/view.js), CAST's bodies, PLAY's game/shows.js.
import { createSound } from './out/sound.js';
import { FEET } from './out/ground.js';
import { TUNE } from './tune.js';

export const PARTS = 4; // what is built below, for the loading bar

export const spots = () => [];

// how you walk out here (out/ground.js has the numbers). Before main.js makes the camera, which reads them
Object.assign(TUNE, FEET);

export async function wire(g) {
  const { stage, part } = g;
  const kit = await part('view/kit', 'loadKit', g.noKit(), stage);
  const cast = await part('cast/cast', 'createCast', g.noCast(), stage, kit, { factions: false }); // no gang out here
  // out here you are the robot, and the wisp has moved into its head: no light of its own, only your place
  const agent = g.noAgent();
  // the story out here, on PLAY's hand. It is main.js's `play` too: begun behind the loading picture
  const play = await part('game/shows', 'createShows', { update() {} }, { ...g, kit, cast, agent });
  // the sounds out here. They start with the first key or click, as browsers ask: the picture hears no keys itself
  const sound = createSound(g.muted);
  for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => sound.start(), true);
  // the sets, the people, the beats: it watches the story and stages it
  const set = await part('out/view', 'createOut', { update() {} }, stage, cast, { ...g, sound }, play);
  // the people out here are the view's, not things of the story, so who speaks is found there (over game/hand.js's own,
  // which createShows has just laid down): the tail of a bubble points at them. And `you` is the body the beats draw, not
  // where you stand
  g.where?.add('person', who => set.speaker?.(who) ?? null);
  g.where?.add('you', part => set.body?.(part) ?? null);
  // Enter beside a guest, or a click on a bubble, comes before the cards and the things: the party takes `open` while
  // somebody in reach has something to say
  g.link.take(['open'], () => !play.busy && Boolean(set.open?.()), () => Boolean(set.ready));
  const page = Object.create(play, {
    mode: { get: () => set.mode ?? play.mode ?? 'walk' }, // the music follows the set
  });
  return {
    kit, agent, play: page,
    hooks: { cast, out: set.hooks },
    handle(e) {
      g.walked(e, agent);
      play.handle?.(e);
      set.handle?.(e);
    },
    target: () => set.target ?? [0, -30],
    draw(drawn, dt) {
      play.update(dt);
      set.update(drawn, dt); // before the bodies move
      cast.update(stage.eye, dt);
      set.late?.(dt);        // and after: the poses
    },
    after(drawn, dt) { set.after?.(drawn, dt); }, // the camera of a beat, once main.js has aimed
  };
}
