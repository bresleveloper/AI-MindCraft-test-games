// THE HELM (docs/visual-comm/plan-b.md 5.14): what to do now in B1's gold panel, red edged and shaken when it is bad; the
// four slabs again, small, on the water before the bow (← → steer, ↑ lean, ↓ let go), the one that helps now gold, each gone
// once you have used it; the knots beside the boat; a red half moon where an eye has you. The state `boat` is told in every
// frame: only what differs is touched. A line too long for the gold panel stands whole over it, and the panel has its short
// form (words/isle.json, boat.short). Packet B5.
import { STRENGTH } from '../place.js';

// [m ahead of you, m to your right], the control of each, and its note of the game's tune (lesson.js). The two at the
// sides stand wide: the sail is always out on the right, and it hid the right one
const SLABS = { up: [12, 0, 'lean', 13], left: [9, -6.5, 'left', 15], right: [9, 6.5, 'right', 14], down: [6, 0, 'letGo', 13] };
const SIZE = [2.2, 2]; // m, wide and deep
const DONE = 1.4;      // s a slab you have used stays mint, then goes
// the lines of the helm that ask for something, by their name in the state (`key`): what helps, and the short form
const HELPS = { seenYou: ['up'], chain: ['right'], fogHold: ['down'], glassRun: ['up', 'down'] };
const SHORT = { chain: 'chain', fogHold: 'fog', glassRun: 'glass', still2: 'look' };
// the lines the goal's own short line says better, with its keys (goals.json, shows; J2, F2-1 and F2-6)
const GOAL = ['lit', 'half', 'cross', 'glassRun'];

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const words = () => glass.words('isle').boat ?? {};
  let boat = null, title = null, curtain = null, dark = null;
  let content = null, knots = '', size = [0, 0], sum = '', long = '', drawn = '', whole = [0, 0];
  const over = glass.root.appendChild(kit.panel()); // the whole sentence of a long one
  over.classList.add('b-at', 'b-off', 'b-M', 'b-c');
  over.style.padding = 'calc(var(--b-u) * 4px) calc(var(--b-u) * 22px)';
  const learnt = new Map(), slabs = new Map(); // id → s its slab still stands · id → { x, y, z, yaw, hit, sent }

  const moon = kit.icon('moon'); // an eye has you
  Object.assign(moon.style, { width: 'calc(var(--b-u) * 44px)', height: 'calc(var(--b-u) * 44px)', color: 'var(--b-red)' });
  const speed = glass.root.appendChild(kit.panel());
  speed.classList.add('b-at', 'b-off', 'b-S');
  speed.style.padding = 'calc(var(--b-u) * 4px) calc(var(--b-u) * 14px)';
  const eye = glass.root.appendChild(el('div', 'b-at b-off b-red'));
  const half = eye.appendChild(kit.icon('moon'));
  Object.assign(half.style, { width: '100%', height: '100%', filter: 'drop-shadow(0 0 8px #F4515B)' });

  const hidden = () => title || curtain || glass.quiet || glass.hidden || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));
  const helps = () => HELPS[boat?.key] ?? [];

  function remove(id) {
    const s = slabs.get(id);
    if (!s) return;
    s.hit.remove();
    slabs.delete(id);
    link.mark(`slab:${id}`, null);
  }
  const clear = () => [...slabs.keys()].forEach(remove);

  // where a slab lies on the glass: the bench says, else its corners
  function place(id, s) {
    const known = link.where(`slab:${id}`);
    if (known) return known.out ? null : [known.x - known.r, known.y - known.r * .45, known.r * 2, known.r * .9];
    const [w, d] = SIZE, c = Math.cos(s.yaw), n = Math.sin(s.yaw), points = [];
    for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = link.where([s.x + lx * w / 2 * c + lz * d / 2 * n, s.y + .18, s.z - lx * w / 2 * n + lz * d / 2 * c]);
      if (!p || p.ahead === false) return null;
      points.push(p);
    }
    const xs = points.map(p => p.x), ys = points.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys);
    return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
  }

  // ---- the slabs, before the bow ----
  function helm(dt) {
    const you = boat && !hidden() ? link.you() : null;
    if (!you) { clear(); return; }
    const asked = helps(), c = Math.cos(you.yaw), s = Math.sin(you.yaw);
    for (const [id, [ahead, right, control, step]] of Object.entries(SLABS)) {
      const pressed = Boolean(boat.input?.[control]);
      if (pressed && !learnt.has(id)) {
        learnt.set(id, DONE);
        link.sound('line', { step });
      }
      const left = learnt.get(id);
      if (left !== undefined) {
        learnt.set(id, left - dt);
        if (left <= 0) { remove(id); continue; }
      }
      const slab = slabs.get(id) ?? { hit: el('div', 'b-at b-off'), sent: '' };
      const x = you.x - s * ahead + c * right, z = you.z - c * ahead - s * right;
      Object.assign(slab, { x, y: you.y, z, yaw: you.yaw });
      if (!slabs.has(id)) { // a click on it is a press of its key (the frame hears data-press)
        slab.hit.dataset.press = id;
        glass.root.prepend(slab.hit);
        slabs.set(id, slab);
      }
      const spec = { at: [x, z], yaw: you.yaw, size: SIZE, glyph: id, tone: left !== undefined ? 'learnt' : asked.includes(id) ? 'now' : 'plain', down: pressed };
      const sent = JSON.stringify([x.toFixed(1), z.toFixed(1), you.yaw.toFixed(2), spec.tone, spec.down]);
      if (sent !== slab.sent) {
        slab.sent = sent;
        link.mark(`slab:${id}`, spec);
      }
      kit.at(slab.hit, place(id, slab));
    }
  }

  link.on('boat', () => {
    const m = link.now('boat'); // what is true now: this part comes late
    boat = m;
    const order = (GOAL.includes(m?.key) && link.now('goal')?.go) || null, short = order ?? words().short?.[SHORT[m?.key]];
    long = !order && short && !short.includes('{') ? m.say : ''; // a short line with its key says it all
    content = m?.say ? { text: short ?? m.say, bad: Boolean(m.bad), before: m.key === 'seenYou' ? moon : undefined, key: order ?? m.say, hold: m.key === 'glassRun' } : null;
    const text = m ? (words().knots ?? '').replace('{n}', Math.round(m.knots ?? 0)) : '';
    if (text !== knots) {
      knots = text;
      speed.textContent = text;
      sum = '';
    }
    if (!m) glass.get('panel')?.set('boat', null);
  });
  link.on('title', m => { title = m; if (m) learnt.clear(); });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  return {
    wants() {
      if (!boat || hidden()) return [];
      const S = glass.sizes(), now = `${knots.length}|${S.W}x${S.H}`, wants = [];
      if (now !== sum) {
        sum = now;
        size = kit.measure(speed);
      }
      const you = link.you();
      wants.push(you // beside the boat
        ? { id: 'knots', side: 'world', how: 'over', ref: [you.x + Math.cos(you.yaw) * 5, 1.5, you.z - Math.sin(you.yaw) * 5], w: size[0] + 1, h: size[1], strength: STRENGTH.rows }
        : { id: 'knots', side: 'end', y: S.rows.y, w: size[0] + 1, h: size[1], strength: STRENGTH.rows });
      if (long) {
        const line = `${long}|${S.W}x${S.H}`;
        if (line !== drawn) {
          drawn = line;
          over.textContent = long;
          over.style.maxWidth = `${S.panel.max}px`;
          whole = kit.measure(over);
        }
        wants.push({ id: 'boat:line', side: 'bottom', y: S.panel.y - whole[1] - S.gap, w: whole[0] + 1, h: whole[1], strength: STRENGTH.strip });
      }
      if (boat.key === 'seenYou' && link.where('eye:0')) {
        const d = Math.round(72 * S.u);
        wants.push({ id: 'eye', side: 'world', how: 'sign', ref: 'eye:0', w: d, h: d, edge: [d, d], strength: STRENGTH.sign });
      }
      return wants;
    },
    put(boxes) {
      kit.at(over, boxes['boat:line'] ?? null);
      kit.at(speed, boxes.knots ?? null);
      kit.at(eye, boxes.eye ?? null);
    },
    frame(t, dt) {
      helm(dt);
      if (content) glass.get('panel')?.set('boat', content);
    },
    probe: () => ({}),
    size() { sum = drawn = ''; },
    end() {
      clear();
      glass.get('panel')?.set('boat', null);
      speed.remove();
      over.remove();
      eye.remove();
    },
  };
}
