// The part of the page for the world outside (main.js loads it for the world 'out'): the three sets, the people, the ten
// beats. OUT's view (out/view.js), CAST's bodies, PLAY's game/shows.js.
export const PARTS = 4; // what is built below, for the loading bar

export const spots = () => [];

export async function wire(g) {
  const { stage, part } = g;
  const kit = await part('view/kit', 'loadKit', g.noKit(), stage);
  const cast = await part('cast/cast', 'createCast', g.noCast(), stage, kit, { factions: false }); // no gang out here
  // out here you are the robot, and the wisp has moved into its head: no light of its own, only your place
  const agent = g.noAgent();
  // the story out here, on PLAY's hand. It is main.js's `play` too: begun behind the loading picture, and takes the keys
  const play = await part('game/shows', 'createShows', { update() {} }, { ...g, kit, cast, agent });
  // the sets, the people, the beats: it watches the story and stages it
  const set = await part('out/view', 'createOut', { update() {} }, stage, cast, g, play);
  const page = Object.create(play, {
    mode: { get: () => set.mode ?? play.mode ?? 'walk' }, // the music follows the set
    key: { value: e => (!play.busy && set.key?.(e)) || play.key(e) }, // a beat takes a key first: Enter beside a guest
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
