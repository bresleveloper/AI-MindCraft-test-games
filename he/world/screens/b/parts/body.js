// YOUR BODY (docs/visual-comm/plan-b.md 5.15): under your traits and folded with them (traits.js keeps the fold). The
// outline of you: a part that is yours is filled in its maker's colour, your own in mint; one that you do not have is
// dotted. A key hangs only at a limb that works, and the ring round your legs fills while they rest. Packet B5.
import { STRENGTH } from '../place.js';

const MEMORY = 'aimindcraft-he-world-b', TODAY = 'aimindcraft-he-traits'; // where the fold of the traits is kept
const FACTIONS = ['wardens', 'strays', 'socks'];
const DOES = { eye: 'ping', voice: 'call', arms: 'grab', heart: 'hover', legs: 'dash' }; // as `works` names them
// the key of a limb: the cap, its width at 1920 where the cap's own is too wide, and where it stands in the panel
const KEYS = {
  eye: ['ping', undefined, { right: '0', top: '0' }], voice: ['call', undefined, { left: '0', top: '12%' }],
  arms: ['grab', undefined, { left: '0', top: '44%' }], heart: ['jump', 64, { right: '0', top: '36%' }], legs: ['dash', undefined, { right: '0', bottom: '0' }],
};
const LOOK = { // the line and the fill of each maker
  own: ['var(--b-mint)', 'rgba(143,245,225,.3)'], wardens: ['var(--b-wardens)', 'rgba(30,111,255,.55)'],
  strays: ['var(--b-strays)', 'rgba(184,245,60,.26)'], socks: ['var(--b-socks)', 'rgba(240,69,159,.42)'], none: ['var(--b-dim)', 'none'],
};
// a limb: the outline of a line with round ends, from a to b, r thick
function limb([x1, y1], [x2, y2], r) {
  const a = Math.atan2(y2 - y1, x2 - x1), s = Math.sin(a) * r, c = Math.cos(a) * r;
  const to = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
  return `M${to(x1 + s, y1 - c)}L${to(x2 + s, y2 - c)}A${r},${r} 0 0 1 ${to(x2 - s, y2 + c)}L${to(x1 - s, y1 + c)}A${r},${r} 0 0 1 ${to(x1 + s, y1 - c)}Z`;
}
const DRAWING = { // 100 x 150, as today's set draws it; the switch is on your back, so it is drawn first
  switch: '<rect x="56.5" y="45" width="9" height="9" rx="2"/>',
  arms: `<path d="${limb([28, 47], [17, 90], 5.5)}"/><path d="${limb([72, 47], [83, 90], 5.5)}"/>`,
  legs: `<path d="${limb([43, 92], [39, 134], 6.2)}"/><path d="${limb([57, 92], [61, 134], 6.2)}"/><ellipse cx="36.5" cy="144" rx="9" ry="4"/><ellipse cx="63.5" cy="144" rx="9" ry="4"/>`,
  heart: '<path d="M35 41H65Q70 41 69 46L64 81Q63 86 58 86H42Q37 86 36 81L31 46Q30 41 35 41Z"/><circle class="core" cx="50" cy="57" r="7"/>',
  eye: '<circle cx="50" cy="20" r="16"/><circle class="core" cx="50" cy="18.5" r="6.5"/>',
  voice: '<path class="mouth" d="M43 28.5Q50 34.5 57 28.5"/>',
};

export function create(glass) {
  const { kit, link, store } = glass;
  const box = glass.root.appendChild(kit.panel());
  box.classList.add('b-at', 'b-off');
  const figure = kit.svg('svg', { viewBox: '0 0 100 150', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  Object.assign(figure.style, {
    position: 'absolute', left: 'calc(50% - var(--b-u) * 50px)', top: 'calc(var(--b-u) * 30px)',
    width: 'calc(var(--b-u) * 100px)', height: 'calc(var(--b-u) * 150px)', direction: 'ltr',
  });
  const groups = Object.fromEntries(Object.entries(DRAWING).map(([id, shapes]) => {
    const group = kit.svg('g', { 'data-part': id });
    group.innerHTML = shapes;
    figure.append(group);
    return [id, group];
  }));
  const ring = kit.svg('circle', { cx: 50, cy: 116, r: 31, fill: 'none', 'stroke-width': 3, transform: 'rotate(-90 50 116)' });
  ring.style.stroke = 'var(--b-mint)';
  figure.append(ring);
  box.append(figure);

  let body = null, hud = null, card = null, film = null, title = null, curtain = null, dark = null;
  let drawn = '', rest = -1, had = null, born = false;
  const caps = new Map();

  const model = () => body ?? hud?.body ?? null;
  const userFolded = () => {
    let kept = null;
    try { kept = JSON.parse(store.get(MEMORY) ?? 'null')?.traits; } catch { /* a spoilt memory: as if none */ }
    return (kept ?? store.get(TODAY)) === 'folded';
  };
  const folded = () => card || innerWidth < 1024 || innerHeight < 600 || (hud?.traits?.length > 0 && userFolded());
  const hidden = () => title || curtain || (glass.quiet && !card && !film)
    || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));

  function part(m, id) {
    const p = m[id] === undefined && id === 'eye' ? ['own', 1] : m[id]; // you have had your eye all along
    if (!p) return null;
    const [by, done = 1] = Array.isArray(p) ? p : [p.by, p.drawn];
    return { maker: [by, `${by}s`].find(one => FACTIONS.includes(one)) ?? 'own', done };
  }
  const works = (m, id) => Boolean(part(m, id)) && (m.works ?? []).includes(DOES[id]);

  function draw(m) {
    const S = glass.sizes(), sum = JSON.stringify([Object.keys(DRAWING).map(id => m[id]), m.works, S.W, S.H]);
    if (sum !== drawn) {
      drawn = sum;
      rest = -1;
      box.setAttribute('aria-label', glass.words('isle').body?.body ?? '');
      const mine = new Set();
      for (const [id, group] of Object.entries(groups)) {
        const p = part(m, id), [line, fill] = LOOK[p?.maker ?? 'none'];
        if (p) mine.add(id);
        Object.assign(group.style, { stroke: line, fill, strokeWidth: p ? '2' : '2.4', strokeDasharray: p ? '' : '0.1 4.4', display: !p && id === 'switch' ? 'none' : '' });
        for (const shape of group.children) {
          if (shape.classList.contains('core')) shape.style.fill = p ? line : 'none';
          if (shape.classList.contains('mouth')) shape.style.fill = 'none';
          const growing = p && p.done < 1; // a part that is being drawn grows along its line
          if (growing) shape.setAttribute('pathLength', '100');
          else shape.removeAttribute('pathLength');
          shape.style.strokeDasharray = growing ? `${Math.round(p.done * 100)} 100` : '';
          if (p && had && !had.has(id) && !glass.calm) { // a new one draws itself in, once
            shape.setAttribute('pathLength', '100');
            shape.animate([{ strokeDasharray: '0 100' }, { strokeDasharray: '100 0' }], { duration: 1300, easing: 'ease-in-out' }).onfinish = () => shape.removeAttribute('pathLength');
          }
        }
      }
      had = mine;
      for (const [id, [name, width, at]] of Object.entries(KEYS)) {
        const on = works(m, id);
        if (on && !caps.has(id)) {
          const cap = kit.cap(name, { size: 'small', width });
          Object.assign(cap.style, { position: 'absolute', ...at });
          box.append(cap);
          caps.set(id, cap);
        } else if (!on && caps.has(id)) {
          caps.get(id).remove();
          caps.delete(id);
        }
      }
    }
    const ready = works(m, 'legs') ? Math.max(0, Math.min(1, m.ready?.legs ?? 1)) : 1;
    if (ready === rest) return;
    rest = ready;
    ring.style.display = ready < 1 ? '' : 'none';
    ring.style.strokeDasharray = `${(ready * 2 * Math.PI * 31).toFixed(1)} 999`;
  }

  link.on('body', () => { body = link.now('body'); }); // what is true now: a part that comes late hears old states again
  link.on('hud', () => { hud = link.now('hud'); });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) { had = null; born = false; } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  return {
    wants() {
      const m = model();
      if (!m || folded() || hidden()) return [];
      draw(m);
      const S = glass.sizes();
      return [{ id: 'body', side: 'start', y: S.traits.y, w: Math.round(S.body.w * 1.25), h: S.body.h, strength: STRENGTH.map - .1 }]; // a corner, under the traits (J2, F1-8)
    },
    put(boxes) {
      kit.at(box, boxes.body ?? null);
      if (born || !boxes.body) return;
      born = true;
      glass.born(box, 'you');
      link.sound('spark');
    },
    frame() {},
    probe: () => ({}),
    size() { drawn = ''; },
    end() { box.remove(); },
  };
}
