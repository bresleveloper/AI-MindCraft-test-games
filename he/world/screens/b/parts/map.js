// The map (docs/visual-comm/plan-b.md 5.4, 5.9): round, at the island's side of the top, calm at 85% until something on it
// changes. On the island's painting: you, the goal, shut doors, the lights and the people you know, as dots. The small −
// folds it, and that is kept. On the big island its [Tab] cap, gold for the lesson of it. Born when the lessons are over.
// Packet B1.
import { STRENGTH } from '../place.js';
import { drawGuest, drawQuest, drawToys, toFind } from '../marks.js';

const EVERY = .1, AROUND = 210, NEW = 3; // s between drawings · m the big island's map shows round you · s of the mint ring
const SPARED = 150;                      // m: a free jump that saves this much is worth the gold [Tab]
const SPAN = [6, 40, 195];               // the first island, until the chart says
const MEMORY = 'aimindcraft-he-world-b', TODAY = 'aimindcraft-he-map';

export function create(glass) {
  const { kit, link, store } = glass, C = kit.COLOURS;
  const DOT = { shut: C.white, ask: C.gold, hack: C.pink, over: 'rgba(176, 188, 216, .6)' }; // a lock
  const box = glass.root.appendChild(kit.el('div', 'b-at b-off'));
  const disc = kit.el('div', 'b-map'), canvas = disc.appendChild(kit.el('canvas'));
  Object.assign(disc.style, { width: '100%', height: '100%', overflow: 'hidden' });
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
  const tab = kit.cap('map', { size: 40 });
  Object.assign(tab.style, { position: 'absolute', bottom: '0', insetInlineEnd: '0' });
  const press = (sign, to) => {
    const node = kit.el('button', 'b-round', kit.icon(sign));
    node.type = 'button';
    node.setAttribute('aria-label', glass.game.ui?.map?.name ?? '');
    node.addEventListener('mousedown', e => e.preventDefault());
    node.addEventListener('click', () => fold(to));
    return node;
  };
  const minus = press('minus', true), plus = press('plus', false);
  Object.assign(minus.style, { position: 'absolute', bottom: '0', insetInlineStart: '0' });

  const memory = () => { try { return JSON.parse(store.get(MEMORY) ?? 'null') ?? {}; } catch { return {}; } };
  let folded = (memory().map ?? store.get(TODAY)) === 'folded';
  let map = null, goal = null, lesson = null, first = null, settings = null, card = null, film = null, title = null, curtain = null, dark = null, can = [];
  let stale = true, built = null, last = -Infinity, seen = null, ring = null, newUntil = 0, unborn = false, size = [0, 0];

  function fold(to) {
    folded = to;
    store.set(MEMORY, JSON.stringify({ ...memory(), map: to ? 'folded' : 'open' }));
    built = null;
  }

  function build() {
    const S = glass.sizes(), shape = `${folded} ${can.includes('map')} ${S.map.d}`;
    if (shape === built) return;
    built = shape;
    if (folded) {
      const name = kit.pill(glass.game.ui?.map?.name ?? '');
      box.replaceChildren(plus, name);
      Object.assign(box.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 8px)' });
      const [w, h] = kit.measure(box);
      size = [w + 1, h];
    } else {
      box.replaceChildren(disc, minus, ...(can.includes('map') ? [tab] : []));
      box.style.display = 'block';
      size = [S.map.d, S.map.d];
      stale = true;
    }
  }

  function draw() {
    const d = glass.sizes().map.d, isle = settings?.world === 'isle';
    const chart = link.chart(isle ? 'isle' : 'home'), dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(d * dpr);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    // drawn by the processor: on the graphics card the painting and the marks took 15 MB of it (check/speed.mjs)
    const g = canvas.getContext('2d', { willReadFrequently: true }), you = link.you() ?? { x: 0, z: 0, yaw: 0 };
    const [cx, cz, reach] = isle ? [you.x, you.z, AROUND] : chart?.atlas?.span ?? SPAN;
    const k = d / 221, s = d / (2 * reach), X = x => (x - cx + reach) * s, Z = z => (z - cz + reach) * s; // k: 1 on a 1080 screen
    const on = (at, room) => { // a point of the world on the map, pulled in to the rim when it lies outside
      const dx = X(at[0]) - d / 2, dz = Z(at.length > 2 ? at[2] : at[1]) - d / 2, t = Math.min(1, (d / 2 - room * k) / Math.hypot(dx, dz));
      return [d / 2 + dx * t, d / 2 + dz * t];
    };
    const dot = ([x, y], r, fill, line = C.night, width = 1.4) => {
      g.beginPath();
      g.arc(x, y, r * k, 0, Math.PI * 2);
      if (fill) { g.fillStyle = fill; g.fill(); }
      g.strokeStyle = line;
      g.lineWidth = width * k;
      g.stroke();
    };
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, d, d);
    g.lineCap = g.lineJoin = 'round';
    chart?.draw(g, cx, cz, reach, d, 0, 0);
    if (!chart?.ready) stale = true;
    const atlas = chart?.atlas;
    if (isle) { // whose ground is whose, and the places; on the first island the painting has them
      for (const b of atlas?.blocks ?? []) {
        const holder = map.turf?.[b.id] ?? b.holder, r = b.r * s;
        if (!C[holder]) continue;
        g.save();
        g.translate(X(b.x), Z(b.z));
        g.rotate((b.turn ?? 0) * Math.PI / 180);
        g.globalAlpha = .32;
        g.fillStyle = C[holder];
        g.beginPath();
        g.roundRect(-r, -r, 2 * r, 2 * r, (b.corner ?? 9) * s);
        g.fill();
        g.restore();
      }
      // your friends' gifts, as the big map has them (marks.js)
      if (atlas) drawToys(g, { powers: map.powers ?? link.now('hud')?.powers, eyes: map.eyes, atlas, at: (x, z) => [X(x), Z(z)], s, hole: Math.max(7, 5.5 * k, 1.4 * s) });
      for (const p of atlas?.places ?? []) chart.sign?.(g, p.id, X(p.at[0]), Z(p.at[1]), 22 * k, p.tint);
    }
    (atlas?.meadows ?? []).forEach(([x, z], i) => { // the lights of each meadow: fewer dots as you eat them
      const lights = map.lights?.[i] ?? 0;
      for (let n = 0; n < Math.ceil(5 * Math.min(1, lights / 22)); n++) dot([X(x) + Math.cos(n * 1.26) * 5 * k * (n > 0), Z(z) + Math.sin(n * 1.26) * 5 * k * (n > 0)], 1.8, C.goldEdge, C.night, 1);
    });
    for (const m of map.marks ?? []) if (m.lock) dot(on(m.at, 6), 3.4, DOT[m.lock] ?? DOT.over);
    for (const m of map.marks ?? []) if (m.name) dot(on(m.at, 6), 4.6, m.tint, C.night, 1.8);
    if (isle) { // the quests not done yet and the guests still to find, where they are on the picture
      const inView = a => Math.hypot(X(a[0]) - d / 2, Z(a[1]) - d / 2) <= d / 2 + 6 * k;
      for (const q of map.quests ?? []) if (!q.done && inView(q.at)) drawQuest(g, [X(q.at[0]), Z(q.at[1])], 5.5 * k, false);
      for (const guest of toFind(map, glass.game.guests, link.now('hud')?.map)) if (guest.at && inView(guest.at)) drawGuest(g, [X(guest.at[0]), Z(guest.at[1])], 4.6 * k, false);
    }
    const to = goal?.at ?? map.next;
    ring = to ? on(to, 16) : null;
    if (ring) { // wider than your arrow: when you stand on it, it is still seen round you
      dot(ring, 13.5, null, C.night, 5);
      dot(ring, 13.5, null, C.gold, 2.8);
    }
    g.save();
    g.translate(...on([you.x, you.z], 8));
    g.scale(k, k);
    g.rotate(-(you.yaw ?? 0));
    g.beginPath(); // what you look at, faintly
    g.moveTo(0, 0);
    g.arc(0, 0, 34, -Math.PI / 2 - .55, -Math.PI / 2 + .55);
    g.fillStyle = 'rgba(255, 244, 216, .42)';
    g.fill();
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(8, 8);
    g.lineTo(0, 4);
    g.lineTo(-8, 8);
    g.closePath();
    g.strokeStyle = C.night;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
  }

  const soon = () => { stale = true; };
  // a free jump that would spare you the run: [Tab] is gold while it would (J2, F2-3)
  const spares = () => {
    const you = link.you(), to = goal?.at;
    if (!you || !to || !can.includes('map') || !map?.ports) return false;
    const [x, z] = [to[0], to.length > 2 ? to[2] : to[1]], run = Math.hypot(x - you.x, z - you.z);
    return run > SPARED && map.ports.some(p => p.state === 'free' && p.at && Math.hypot(x - p.at[0], z - p.at[1]) < run - SPARED);
  };
  link.on('map', m => {
    map = m;
    stale = true;
    const names = (m?.marks ?? []).filter(x => x.name).map(x => x.id).join();
    if (seen !== null && m && names !== seen) newUntil = null; // somebody new on it: a mint ring a while
    if (m) seen = names;
  });
  link.on('goal', m => { goal = m; soon(); });
  link.on('lesson', m => { lesson = m; });
  link.on('first', m => { first = m; if (m?.phase === 'lessons') unborn = true; });
  link.on('settings', m => { settings = m; soon(); built = null; });
  link.on('can', m => { can = m ?? []; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) seen = null; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  let me = null;
  const shut = () => title || curtain || card || (glass.quiet && !film) || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));
  const shown = () => Boolean(map) && ['home', 'isle'].includes(settings?.world ?? 'home') && first?.phase !== 'lessons' && !shut();

  return {
    wants() {
      if (!shown()) return [];
      build();
      return [{ id: 'map', side: 'end', y: glass.sizes().map.y, w: size[0], h: size[1], strength: STRENGTH.map }];
    },
    put(boxes) {
      kit.at(box, boxes.map ?? null);
      if (!boxes.map) return;
      if (unborn) { unborn = false; glass.born(box, 'you'); link.sound('spark'); }
    },
    frame(t) {
      if (newUntil === null) newUntil = t + NEW;
      disc.classList.toggle('b-new', t < newUntil);
      const told = lesson?.intent === 'map' && lesson.by === 'nobody', spare = !told && spares();
      kit.state(tab, told || spare ? 'now' : 'plain');
      tab.style.opacity = spare ? '.85' : ''; // a shortcut, a shade calmer than the goal's sign, which stands first
      if (folded || box.classList.contains('b-off')) return;
      const you = link.you();
      if (you && (!me || Math.hypot(you.x - me.x, you.z - me.z) > .8 || Math.abs(Math.atan2(Math.sin(you.yaw - me.yaw), Math.cos(you.yaw - me.yaw))) > .04)) stale = true;
      if (!stale || t - last < EVERY) return;
      last = t;
      stale = false;
      me = you && { x: you.x, z: you.z, yaw: you.yaw ?? 0 };
      draw();
    },
    probe() {
      if (box.classList.contains('b-off')) return {};
      const at = [box.offsetLeft, box.offsetTop, box.offsetWidth, box.offsetHeight];
      return { map: { box: at, ring: ring && !folded ? [Math.round(at[0] + ring[0]), Math.round(at[1] + ring[1])] : null } };
    },
    end() { box.remove(); },
  };
}
