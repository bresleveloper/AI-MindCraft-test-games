// The minimap of the first island, top right (docs/plan-babylon.md, section 4). From game/map.js (packet A2 of
// docs/visual-comm/plan-b.md): the painting of the island is view/home/chart.js now, asked for as the service `chart`,
// and whose name shows and which doors are shut is the game's (game/mapmarks.js), heard in the state `map`. Over the
// painting, at most ten times a second: you, what is next (a gold ring, wider than your arrow), the lights left in each
// meadow (cream dots, fewer as you eat them), the locks, and a pin with a name for Tirza, for each errand of hers that is
// open, for whom NEXT sends you to help and, on Friday, for the places you can still visit: never more than four names.
// The minus in its corner folds it, and that is kept. ui.css says when it is off the screen. Its words are ui.map's.
//   const map = createMap(root, { words, calm, chart, store }); // root: #game. words: ui.map. chart(): link.chart('home')
//                                                            // or null. store: the set's own (get, set)
//   map.set(state);          // the state `map`: { marks: [{ id, at, name, tint, lock }], errand, next, lights }
//   map.turn(x, z, yaw);     // each frame. yaw: the camera's, 0 looks north
//   map.boxes();             // what it covers, in px: names over things step aside
//   map.end();
const SPAN = [6, 40, 195];            // m: the round piece of the world that it shows, until the chart says
const EVERY = 100;                    // ms: redrawn at most so often
const FOLD = 'aimindcraft-he-map';       // it is open until you fold it away, and that is kept
const INK = 'rgba(8, 14, 34, .85)';   // round every mark, or it is lost on the island
const GOLD = '#FFB84D';               // what is next: on the island gold is for it, the Window and you
const CREAM = '#FFF3DC';              // the lights
const DOT = { shut: '#F4F8FF', ask: '#FFC46B', hack: '#FF4F8B', over: 'rgba(176, 188, 216, .6)' }; // a lock
const CLUSTER = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)])];
const TAU = Math.PI * 2;

export function createMap(root, { words = {}, calm, chart = () => null, store = null }) {
  const make = (tag, className, ...inside) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...inside);
    return node;
  };
  const fold = make('b', ''), button = make('button', '', fold, make('span', '', words.name ?? ''), make('i', ''));
  button.type = 'button';
  button.setAttribute('aria-label', words.name ?? '');
  const canvas = make('canvas', ''), names = make('div', 'names');
  const legend = [['○', words.next], ['', words.lights], ['▲', words.you]]; // the dots of a meadow are drawn by ui.css
  const key = make('div', 'key', ...legend.map(([mark, word]) => make('span', '', make('i', '', mark), word ?? '')));
  const el = make('div', '', canvas, names, key, button);
  el.id = 'map';
  root.append(el);
  const g = canvas.getContext('2d', { willReadFrequently: true });

  let now = { marks: [], errand: false, next: null, lights: null };
  let me = null;               // { x, z, yaw } as it was last drawn
  let stale = true, last = -Infinity, timer = 0, retry = 0, folded = store?.get(FOLD) === 'folded';

  const named = () => (now.marks ?? []).filter(m => m.name);
  // a name at the left of the map. A new one comes with a pulse: that is how you learn what the map is for
  function chip(mark) {
    const node = make('span', '', mark.name);
    node.dataset.id = mark.id;
    node.style.setProperty('--tint', mark.tint);
    if (!calm) {
      node.className = 'new';
      node.addEventListener('animationend', () => node.classList.remove('new'));
    }
    return node;
  }
  function write(list) {
    const had = new Map([...names.children].map(n => [n.dataset.id, n]));
    if ([...had.keys()].join() !== list.map(m => m.id).join()) names.replaceChildren(...list.map(m => had.get(m.id) ?? chip(m)));
    [...names.children].forEach((node, i) => {
      if (node.textContent !== list[i].name) node.textContent = list[i].name;
      node.style.setProperty('--tint', list[i].tint);
    });
  }

  function draw() {
    timer = 0;
    last = performance.now();
    const wide = canvas.clientWidth, D = canvas.clientHeight; // the map is D across; its canvas is wider, for the lines
    if (!wide) return; // off the screen: it stays stale
    stale = false;
    if (canvas.width !== wide * 2 || canvas.height !== D * 2) Object.assign(canvas, { width: wide * 2, height: D * 2 });
    const painted = chart(), [mx, mz, reach] = painted?.atlas?.span ?? SPAN;
    const off = wide - D, k = D / 221, s = D / (2 * reach); // k: 1 on a 1080 screen
    const X = x => (x - mx + reach) * s, Z = z => (z - mz + reach) * s;
    // a point of the world on the map, pulled in to the rim if it lies outside
    const on = (at, room) => {
      const x = at[0], z = at.length > 2 ? at[2] : at[1];
      const dx = X(x) - D / 2, dz = Z(z) - D / 2, far = Math.hypot(dx, dz), t = Math.min(1, (D / 2 - room * k) / far || 1);
      return [D / 2 + dx * t, D / 2 + dz * t];
    };
    const disc = ([x, y], r, fill, line = INK, width = 1.3) => {
      g.beginPath();
      g.arc(x, y, r * k, 0, TAU);
      if (fill) { g.fillStyle = fill; g.fill(); }
      g.strokeStyle = line;
      g.lineWidth = width * k;
      g.stroke();
    };
    g.setTransform(2, 0, 0, 2, 2 * off, 0);
    g.clearRect(-off, 0, wide, D);
    g.lineCap = g.lineJoin = 'round';
    painted?.draw(g, mx, mz, reach, D, 0, 0);
    if (!painted?.ready) retry ||= setTimeout(() => { retry = 0; again(); }, 300);

    (painted?.atlas?.meadows ?? []).forEach(([x, z], f) => { // the lights of each meadow: a dot fewer for every few that you eat
      const dots = Math.ceil(CLUSTER.length * Math.min(1, (now.lights?.[f] ?? 0) / 22));
      for (const [dx, dy] of CLUSTER.slice(0, dots)) disc([X(x) + dx * 3.4 * k, Z(z) + dy * 3.4 * k], 1.6, CREAM, INK, 1.1);
    });
    for (const m of now.marks ?? []) if (m.lock) disc(on(m.at, 5), 3, DOT[m.lock] ?? DOT.over);
    const ids = [...names.children].map(n => n.dataset.id);
    const tirza = (now.marks ?? []).find(m => m.id === 'tirza' && !m.name);
    if (tirza && !ids.includes('tirza')) disc(on(tirza.at, 5), 3, tirza.tint); // her errands are over

    const list = named();
    const pins = [...names.children].map((n, i) => ({ to: on(list[i].at, 5), y: n.offsetTop + n.offsetHeight / 2, tint: list[i].tint }));
    for (const { to, y, tint } of pins) for (const [width, colour] of [[3.8, INK], [1.6, tint]]) {
      g.beginPath();
      g.moveTo(-off, y);
      g.lineTo(...to);
      g.strokeStyle = colour;
      g.lineWidth = width * k;
      g.stroke();
    }
    if (now.next) { // wider than your arrow: when you stand on it, it is still seen round you
      const to = on(now.next, 16);
      disc(to, 13.5, null, INK, 5);
      disc(to, 13.5, null, GOLD, 2.6);
    }
    for (const { to, tint } of pins) disc(to, 3.8, tint, '#0A1024', 1.6); // over the ring: a name's dot is not lost in it
    if (me) {
      g.save();
      g.translate(...on([me.x, me.z], 7));
      g.scale(k, k);
      g.rotate(-me.yaw);
      g.beginPath(); // what you look at, faintly: with it nobody takes your arrow for the mouse's
      g.moveTo(0, 0);
      g.arc(0, 0, 34, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      g.fillStyle = 'rgba(255, 244, 216, .42)';
      g.fill();
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(7.5, 7);
      g.lineTo(0, 3);
      g.lineTo(-7.5, 7);
      g.closePath();
      g.strokeStyle = '#0A1024';
      g.lineWidth = 2.6;
      g.stroke();
      g.fillStyle = '#FFF4D8';
      g.fill();
      g.restore();
    }
  }
  function soon() {
    if (timer) return;
    const wait = last + EVERY - performance.now();
    if (wait > 0) timer = setTimeout(draw, wait);
    else draw();
  }
  const again = () => { stale = true; soon(); };

  function shut(to) {
    folded = to;
    el.classList.toggle('folded', folded);
    fold.textContent = folded ? '+' : '−';
    button.setAttribute('aria-expanded', String(!folded));
  }
  button.addEventListener('click', () => {
    shut(!folded);
    store?.set(FOLD, folded ? 'folded' : 'open');
    again();
  });
  shut(folded);
  const sized = new ResizeObserver(again); // draws it when it comes on the screen, and again when the window changes it
  sized.observe(canvas);

  return {
    set(state) {
      now = { marks: [], errand: false, next: null, lights: null, ...state };
      write(named());
      button.classList.toggle('errand', Boolean(now.errand));
      again();
    },
    turn(x, z, yaw) {
      if (!me || Math.hypot(x - me.x, z - me.z) > 0.8 || Math.abs(Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw))) > 0.04) {
        me = { x, z, yaw };
        stale = true;
      }
      if (stale) soon();
    },
    boxes: () => [canvas, ...names.children, key, button].map(n => n.getBoundingClientRect()).filter(b => b.width),
    end() {
      sized.disconnect();
      clearTimeout(timer);
      clearTimeout(retry);
      el.remove();
    },
  };
}
