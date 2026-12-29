// WHAT A SCREEN MAY ASK AT ANY TIME (docs/visual-comm/plan-b.md, 3.4; api/contract.js, SERVICES). boot.js makes them with
// the link, before there is a world; main.js hands them the world when it is built (hand). Until then there is no place to
// say and no map. A SHELL file.

// how large your marks are, in metres: the heart, and the circles round it (view/agent.js)
const MARKS = { heart: 0.7, mind: 0.1, rule: 0.165, tool: 0.16, bag: 0.17 };
// the pictures that are not a card's: the title's (where you will stand) and the endings'. All others are in assets/window/
const TITLE = ['home', 'climb', 'sea', 'isle', 'out'], ENDINGS = ['letOut', 'loose', 'stayed', 'truce', 'two'];
const PAINTERS = {
  home: async () => (await import('./view/home/chart.js')).createChart(),
  isle: async options => (await import('./isle/view/chart.js')).createChart(options),
};
// a point through a matrix of the engine (16 numbers, rows first)
const times = ([x, y, z, w], m) => [0, 1, 2, 3].map(i => x * m[i] + y * m[4 + i] + z * m[8 + i] + w * m[12 + i]);

export function createServices() {
  // main.js's: { begin, stage, state, view, audio, agent(), ground(x, z), goal(), known(x, z) }, and in a linked world
  // you() (where you are drawn: at sea your state stays on the jetty) and mark(id, spec) (view/floor.js)
  let world = null;
  const marks = new Map();    // what a set has put on the ground before there was a floor: id → spec
  const kinds = new Map();    // where.add: the first word of a ref → fn(the rest of it) → [x, y, z, radius] or null
  const painters = new Map(); // 'home' | 'isle' → its painter, or null while it is fetched

  // a ref as a point of the world, [x, y, z, radius in metres], or null
  function point(ref) {
    if (Array.isArray(ref)) return [ref[0], ref[1], ref[2], 0];
    const [kind, part, i] = String(ref).split(':');
    const own = kinds.get(kind);
    if (own) return own(String(ref).slice(kind.length + 1)) ?? null;
    if (kind === 'you') {
      const agent = world.agent();
      if (!agent || (part && !Object.hasOwn(MARKS, part))) return null;
      const at = part && part !== 'heart' ? agent.anchor(part, Number(i) || 0) : agent.position;
      return [at.x, at.y, at.z, MARKS[part ?? 'heart']];
    }
    // what is next, and what the open card is about: [x, z] on the ground
    const at = kind === 'goal' ? world.goal() : kind === 'card' ? world.stage.now.about : null;
    return at ? [at[0], world.ground(at[0], at[1]) + 1, at[1], 1] : null;
  }

  // where that is on the glass, with the camera as it stands now
  function where(ref) {
    const p = world && point(ref);
    if (!p) return null;
    const [x, y, z, radius = 0] = p, { camera, engine, eye } = world.stage;
    const canvas = engine.getRenderingCanvas(), W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight;
    const P = camera.getProjectionMatrix().m;
    const [X, Y, , w] = times(times([x, y, z, 1], camera.getViewMatrix().m), P);
    const ahead = w > camera.minZ;
    // the way from the middle of the glass towards it. Behind the camera there is no picture of it: the way to turn is where
    // it lies beside the line of sight, with the picture's own move aside (eye.sx, sy) taken out
    const dx = ahead ? X / w : X + 2 * eye.sx * w, dy = ahead ? Y / w : Y - 2 * eye.sy * w;
    const angle = Math.atan2(-dy * H, dx * W);
    const at = ahead ? { x: (X / w + 1) / 2 * W, y: (1 - Y / w) / 2 * H } : { x: W / 2 + Math.cos(angle) * W, y: H / 2 + Math.sin(angle) * H };
    const me = drawn();
    return {
      ...at, r: ahead ? radius * (H / 2) * P[5] / w : 0, ahead, out: !ahead || at.x < 0 || at.x > W || at.y < 0 || at.y > H, angle,
      metres: Math.hypot(x - me.x, z - me.z),
    };
  }
  const drawn = () => world.you?.() ?? world.state; // where you are on the screen
  // a world's own names, as where.add('guest', id => [x, y, z, radius]). → takes it back
  where.add = (kind, fn) => {
    kinds.set(kind, fn);
    return () => { if (kinds.get(kind) === fn) kinds.delete(kind); };
  };

  const known = (x, z) => world?.known(x, z) ?? 1;
  // one painter for each island, made when first asked for; null until it has come, and where there is none (outside)
  function chart(name) {
    const island = name === 'sea' ? 'home' : name;
    // the first island is painted from the ground as it is laid (world/here.js), so only in its own world
    if (!world || !Object.hasOwn(PAINTERS, island) || (island === 'home' && world.begin.world !== 'home')) return null;
    if (!painters.has(island)) {
      painters.set(island, null);
      PAINTERS[island]({ knownAt: known }).then(made => painters.set(island, made), e => console.error(`services: the map of ${island}: ${e?.stack ?? e}`));
    }
    return painters.get(island);
  }

  return {
    services: {
      where,
      you() {
        const s = world && drawn();
        return s ? { x: s.x, y: s.y, z: s.z, yaw: world.view.yaw, heading: s.heading, speed: s.speed, air: !s.ground, water: s.depth > 0.35 } : null;
      },
      mark(id, spec) { // on the ground of the world (view/floor.js): kept until there is one
        if (world?.mark) world.mark(id, spec);
        else marks.set(id, spec);
      },
      chart,
      known,
      sound: (name, options) => world?.audio.play(name, options) ?? null,
      // the title's are WebP: under 90 KB a JPEG of that much grass turns blocky (check/titles.mjs)
      still: name => new URL(TITLE.includes(name) ? `assets/title/${name}.webp` : `assets/${ENDINGS.includes(name) ? 'endings' : 'window'}/${name}.jpg`, import.meta.url).href,
      time: () => world?.state.time ?? 0,
    },
    hand(made) {
      world = made;
      if (!made.mark) return;
      for (const [id, spec] of marks) made.mark(id, spec);
      marks.clear();
    },
  };
}
