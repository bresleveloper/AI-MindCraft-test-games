// A TELEPHONE THAT RINGS (docs/visual-comm/plan-b.md 5.13, 5.15): a small sign over it, a phone and an arrow to it, at the
// edge of the glass when it is out of the picture (the state `ring`). No words. It goes when its [Enter] is there, when the
// gold sign already stands over it, and under a card or a title. Packet P2b.
import { STRENGTH } from '../place.js';

const TURN = { down: 90, left: 180, right: 0 }; // the arrow is drawn to the right

export function create(glass) {
  const { kit, link } = glass;
  const phone = kit.icon('phone'), arrow = kit.icon('arrow'), pill = kit.pill(phone, arrow);
  Object.assign(pill.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 12px)', padding: 'calc(var(--b-u) * 10px) calc(var(--b-u) * 20px)', outline: 'calc(var(--b-u) * 2px) solid var(--b-white)' });
  for (const sign of [phone, arrow]) Object.assign(sign.style, { width: 'calc(var(--b-u) * 36px)', height: 'calc(var(--b-u) * 36px)' });
  const node = glass.root.appendChild(kit.el('div', 'b-at b-off', pill));
  let ring = null, near = null, goal = null, card = null, film = null, title = null, curtain = null, dark = null;
  let size = null, shaking = null, box = null;

  link.on('ring', m => { ring = m; });
  link.on('near', m => { near = m; });
  link.on('goal', m => { goal = m; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  const shut = () => card || film || title || curtain || glass.quiet || (dark?.why === 'drill' && dark.to > 0);
  // its [Enter] hangs over it (near.js), or the goal is its caller and the gold sign is there
  const there = () => (near?.ref && (near.ref === ring.ref || near.ref.split(':')[1] === ring.who)) || Boolean(goal?.id?.split('|')[0].split(':').includes(ring.who));

  return {
    wants() {
      if (!ring || shut() || there()) return [];
      size ??= kit.measure(node).map(v => v + 4); // the outline round it
      return [{ id: 'ring', side: 'world', how: 'sign', ref: ring.ref ?? 'you', w: size[0], h: size[1], strength: STRENGTH.door }];
    },
    put(boxes) {
      box = boxes.ring ?? null;
      kit.at(node, box);
      if (box) arrow.style.rotate = `${TURN[box.point] ?? 90}deg`;
      // it rings in the picture too
      if (box && !shaking && !glass.calm) shaking = phone.animate([{ rotate: '0deg' }, { rotate: '-18deg' }, { rotate: '14deg' }, { rotate: '-10deg' }, { rotate: '0deg' }, { rotate: '0deg', offset: 1 }], { duration: 1400, iterations: Infinity });
      else if (!box && shaking) { shaking.cancel(); shaking = null; }
    },
    frame() {},
    probe: () => (box ? { ring: { box: [...box], who: ring.who } } : {}),
    size() { size = null; },
    end() { shaking?.cancel(); node.remove(); },
  };
}
