// A THING (docs/visual-comm/plan-b.md 5.10, 5.11): threads from it, or from your bag when it lies there, to the circles each
// answer would fill: blue to the bag, gold to the mind, lilac to the rule over your name. The thread of the row you point
// at is bright, the others dim; you choose, and the thing flies along its thread. Its bubble, with the tail on it, is
// talk.js's, and so is the one mint sentence in it that says, the first time, what the three are. Packet B2.

const TINT = {
  bag: 'var(--b-blue)', mind: 'var(--b-gold)', tool: 'var(--b-mint)',
  rule: 'color-mix(in srgb, color-mix(in srgb, var(--b-pink) 45%, var(--b-blue)) 70%, var(--b-white))', // lilac
};
const BEND = { bag: -90, mind: 40, rule: 110, tool: -40 }; // at 1920: so that threads from one thing do not lie on each other
const FLIGHT = .6, SEEN = 'b.threads'; // s

export function create(glass) {
  const { kit, link, store } = glass;
  const sheet = glass.root.insertBefore(kit.svg('svg', { 'data-full': '', 'aria-hidden': 'true' }), glass.root.firstChild); // under all else
  Object.assign(sheet.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' });
  const threads = new Map(); // option id → { part, ref, path, ring, d }
  const last = new Map();    // the threads as they were last drawn: the card may be gone when the choice is heard of
  let card = null, key = '', flight = null, explaining = false;

  const wanted = m => Boolean(m && m.kind !== 'end' && !m.self && m.about?.startsWith?.('thing:') && m.options.some(o => o.mark));
  const circle = ({ part, i }) => (part === 'mind' || part === 'rule' ? `you:${part}:${i}` : `you:${part}`);
  // a thing that lies in your bag is chosen out of it
  const source = () => (card.meta?.includes(glass.game.ui?.item?.inBag) ? 'you:bag' : card.about);
  const svg = (tag, attrs) => sheet.appendChild(kit.svg(tag, attrs));

  function drop() {
    for (const t of threads.values()) { t.path.remove(); t.ring.remove(); }
    threads.clear();
    explaining = false;
  }
  function build() {
    drop();
    if (!card) return;
    for (const o of card.options) {
      if (!o.mark) continue;
      const colour = TINT[o.mark.part], path = svg('path', { fill: 'none', 'stroke-linecap': 'round' }), ring = svg('circle', { fill: 'none' });
      path.style.stroke = ring.style.stroke = colour;
      path.style.display = ring.style.display = 'none';
      path.style.filter = `drop-shadow(0 0 4px ${colour})`;
      threads.set(o.id, { part: o.mark.part, ref: circle(o.mark), path, ring, d: '' });
    }
    explaining = store.get(SEEN) !== '1';
  }
  function hear() {
    const m = link.now('card'), next = wanted(m) ? m : null;
    const now = next ? JSON.stringify([next.id, next.title, next.about, next.options.map(o => [o.id, o.mark])]) : '';
    if (now === key) { card = next; return; }
    if (card && explaining) store.set(SEEN, '1'); // you have had the three explained once
    key = now;
    card = next;
    build();
  }
  link.on('card', hear);

  // it flies along the thread of what you chose
  glass.on('picked', ({ id }) => {
    const t = last.get(id);
    if (!t || glass.calm) return;
    const path = svg('path', { d: t.d, fill: 'none', stroke: 'none' }), dot = svg('circle', { r: 14 * glass.sizes().u });
    dot.style.fill = TINT[t.part];
    dot.style.filter = `drop-shadow(0 0 12px ${TINT[t.part]})`;
    flight = { path, dot, from: null };
  });
  function draw() {
    const from = link.where(source()), u = glass.sizes().u;
    const pointed = (glass.root.querySelector('button[data-id]:hover') ?? glass.root.querySelector('button[data-id].b-on'))?.dataset.id;
    for (const [id, t] of threads) {
      const to = link.where(t.ref);
      const shown = from && to && !from.out && from.ahead !== false && !to.out && to.ahead !== false;
      t.path.style.display = t.ring.style.display = shown ? '' : 'none';
      if (!shown) continue;
      const dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy) || 1, bend = BEND[t.part] * u;
      const mx = (from.x + to.x) / 2 - dy / far * bend, my = (from.y + to.y) / 2 + dx / far * bend;
      t.d = `M${from.x} ${from.y}Q${mx} ${my} ${to.x} ${to.y}`;
      const on = pointed === id, dim = threads.has(pointed) && !on;
      t.path.setAttribute('d', t.d);
      t.path.style.strokeWidth = `${(on ? 7 : 3.5) * u}px`;
      t.path.style.opacity = t.ring.style.opacity = on ? '1' : dim ? '.25' : '.7';
      for (const [name, value] of Object.entries({ cx: to.x, cy: to.y, r: Math.max(to.r ?? 0, 10 * u) })) t.ring.setAttribute(name, value);
      t.ring.style.strokeWidth = `${(on ? 5 : 3) * u}px`;
      last.set(id, { d: t.d, part: t.part });
    }
  }

  function fly(t) {
    flight.from ??= t;
    const k = (t - flight.from) / FLIGHT;
    if (k >= 1) {
      flight.path.remove();
      flight.dot.remove();
      flight = null;
      return;
    }
    const along = flight.path.getPointAtLength(flight.path.getTotalLength() * (1 - (1 - k) ** 2));
    flight.dot.setAttribute('cx', along.x);
    flight.dot.setAttribute('cy', along.y);
  }

  return {
    wants: () => [],
    put() {},
    frame(t) {
      if (card) draw();
      if (flight) fly(t);
    },
    probe: () => ({}),
    end() {
      drop();
      sheet.remove();
    },
  };
}
