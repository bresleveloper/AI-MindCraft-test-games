// THE THREE SIDES (docs/visual-comm/plan-b.md 5.15): not before the first angry call (hud.standing). A row of three marks,
// each with a small bar: left of the middle they are against you, right of it for you. When one moves, the row opens for
// 6 s into the triangle of who hates whom, with their names. Under the rows under the map. Packet B5.
import { STRENGTH } from '../place.js';

const OPEN = 6; // s
const HATES = { wardens: 'strays', strays: 'socks', socks: 'wardens' };
const IDS = Object.keys(HATES);
const COLOUR = { wardens: 'var(--b-wardens)', strays: 'var(--b-strays)', socks: 'var(--b-socks)' };
const MARKS = { // as today's set draws them: an eye in a square, a lock in a triangle, a smile in a ring
  wardens: '<rect x="-15" y="-15" width="30" height="30" rx="4"/><path class="cut" d="M-10 0Q0 -10 10 0Q0 10 -10 0Z"/><circle r="3.4"/>',
  strays: '<path d="M0 -18L18 13H-18Z"/><rect class="cut" x="-6" y="-1" width="12" height="10" rx="1.5"/><path class="line" d="M-3.8 -1V-5A3.8 3.8 0 0 1 3.8 -5V-3.6"/>',
  socks: '<circle r="16"/><circle class="cut" cx="-5.5" cy="-4" r="2.2"/><circle class="cut" cx="5.5" cy="-4" r="2.2"/><path class="line" d="M-8 3Q0 12 8 3"/>',
};
const size = (node, w, h) => Object.assign(node.style, { width: `calc(var(--b-u) * ${w}px)`, height: `calc(var(--b-u) * ${h}px)` });

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const box = glass.root.appendChild(kit.panel());
  box.classList.add('b-at', 'b-off');
  let hud = null, card = null, film = null, title = null, curtain = null, dark = null;
  let was = null, open = 0, drawn = '', area = [0, 0], born = false;

  const name = id => glass.game.factions?.[id]?.name ?? glass.words('isle').sides?.[id] ?? id.toUpperCase();
  const hidden = () => title || curtain || card || (glass.quiet && !film)
    || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));

  function mark(id, big) {
    const node = kit.svg('svg', { viewBox: '-20 -20 40 40', 'aria-hidden': 'true' });
    node.innerHTML = MARKS[id];
    size(node, big, big);
    node.style.fill = COLOUR[id];
    for (const cut of node.querySelectorAll('.cut')) cut.style.fill = 'var(--b-night)';
    for (const line of node.querySelectorAll('.line')) Object.assign(line.style, { fill: 'none', stroke: 'var(--b-night)', strokeWidth: '2.4' });
    return node;
  }
  // from the middle: left red, right green, five steps each way
  function bar(score, wide) {
    const half = 26, w = Math.min(5, Math.abs(score)) / 5 * half;
    const node = kit.svg('svg', { viewBox: '0 0 52 10', preserveAspectRatio: 'none', 'aria-label': String(score), role: 'img' },
      kit.svg('rect', { x: 0, y: 2, width: 52, height: 6, rx: 3, fill: 'rgba(191,208,234,.28)' }),
      kit.svg('rect', { x: score >= 0 ? half : half - w, y: 2, width: w, height: 6 }),
      kit.svg('rect', { x: half - 1, y: 0, width: 2, height: 10, fill: '#EAF4FF' }));
    node.children[1].style.fill = score >= 0 ? 'var(--b-green)' : 'var(--b-red)';
    size(node, wide, wide / 5.2);
    node.style.direction = 'ltr';
    return node;
  }
  const column = (id, big, ...more) => {
    const node = el('div', '', mark(id, big), ...more);
    Object.assign(node.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'calc(var(--b-u) * 3px)' });
    return node;
  };

  function closed(s) {
    Object.assign(box.style, { display: 'flex', gap: 'calc(var(--b-u) * 18px)', padding: 'calc(var(--b-u) * 6px) calc(var(--b-u) * 14px)', width: '', height: '' });
    box.replaceChildren(...IDS.map(id => column(id, 30, bar(s[id], 52))));
  }
  // the triangle of who hates whom, in px: the Wardens above with their name over the mark, the other two below with it under
  function opened(s) {
    const u = glass.u(), wide = Math.max(300, Math.round(360 * u)), big = 36 * u, side = Math.max(60, 70 * u), pad = Math.max(6, 8 * u);
    const tall = big + Math.max(16, 20 * u) * 1.3 + 17 * u; // a mark, its name and its bar
    const high = Math.round(tall * 2 + pad * 2 + Math.max(44, 70 * u));
    Object.assign(box.style, { display: 'block', padding: '0', width: `${wide}px`, height: `${high}px` });
    const at = { wardens: [wide / 2, pad + tall - big / 2], strays: [side, high - pad - tall + big / 2], socks: [wide - side, high - pad - tall + big / 2] };
    const arrows = kit.svg('svg', { viewBox: `0 0 ${wide} ${high}`, 'aria-hidden': 'true' });
    const toward = ([x, y], [cx, cy]) => { const k = (big / 2 + 6 * u) / Math.hypot(cx - x, cy - y); return [x + (cx - x) * k, y + (cy - y) * k]; };
    for (const [from, to] of Object.entries(HATES)) {
      const a = at[from], b = at[to], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // the two slanted ones bow out, the one below bows up, off the names
      const c = from === 'strays' ? [mid[0], mid[1] - 26 * u] : [mid[0] + (mid[0] < wide / 2 ? -34 : 34) * u, mid[1] - 8 * u];
      const p = toward(a, c), q = toward(b, c), l = Math.hypot(q[0] - c[0], q[1] - c[1]), ux = (q[0] - c[0]) / l, uy = (q[1] - c[1]) / l;
      const tip = 11 * u, half = 6 * u;
      const wing = way => [q[0] - ux * tip - uy * half * way, q[1] - uy * tip + ux * half * way].join(' ');
      const line = kit.svg('path', { d: `M${p.join(' ')}Q${c.join(' ')} ${q.join(' ')}`, fill: 'none', 'stroke-width': Math.max(2, 2.6 * u), 'data-hates': to });
      const head = kit.svg('path', { d: `M${q.join(' ')}L${wing(1)}L${wing(-1)}Z` });
      line.style.stroke = head.style.fill = 'var(--b-red)';
      arrows.append(line, head);
    }
    Object.assign(arrows.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', direction: 'ltr' });
    box.replaceChildren(arrows, ...IDS.map(id => {
      const node = column(id, 36, el('b', 'b-S', name(id)), bar(s[id], 56)), [x, y] = at[id], above = id === 'wardens';
      node.children[1].style.whiteSpace = 'nowrap';
      Object.assign(node.style, { position: 'absolute', left: `${x}px`, translate: '-50% 0', flexDirection: above ? 'column-reverse' : 'column' });
      Object.assign(node.style, above ? { bottom: `${high - y - big / 2}px` } : { top: `${y - big / 2}px` });
      return node;
    }));
  }

  function draw() {
    const s = hud?.standing;
    if (!s) return;
    const S = glass.sizes(), sum = JSON.stringify([IDS.map(id => s[id]), open > 0, S.W, S.H]);
    if (sum === drawn) return;
    drawn = sum;
    if (open > 0) opened(s);
    else closed(s);
    // the triangle's parts are set by hand, so its size is the one it was given
    area = open > 0 ? [parseInt(box.style.width, 10), parseInt(box.style.height, 10)] : kit.measure(box).map((v, i) => v + (i ? 0 : 1));
  }

  link.on('hud', m => {
    const s = m?.standing;
    if (s && was && IDS.some(id => s[id] !== was[id])) open = OPEN;
    if (s) was = s;
    hud = m;
  });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) { was = null; open = 0; born = false; } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  glass.offer('sides', { get open() { return open > 0 && !box.classList.contains('b-off'); } });

  return {
    wants() {
      if (!hud?.standing || hidden()) return [];
      draw();
      return [{ id: 'sides', side: 'end', y: glass.sizes().rows.y, w: area[0], h: area[1], strength: STRENGTH.rows }];
    },
    put(boxes) {
      kit.at(box, boxes.sides ?? null);
      if (born || !boxes.sides) return;
      born = true;
      glass.born(box, 'you');
      link.sound('spark');
    },
    frame(t, dt) { if (open > 0 && !hidden()) open -= dt; },
    probe: () => ({}),
    size() { drawn = ''; },
    end() { box.remove(); },
  };
}
