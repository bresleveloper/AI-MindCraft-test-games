// [Enter] OVER WHAT YOU CAN TALK TO OR LOOK AT (docs/visual-comm/plan-b.md 5.9), with its name, small; gold when nothing else
// is, calm while nothing behind it can be paid for or the story is still being told (J2, F1-5). The lesson of Enter hangs it
// gold over what you walked away from. And a verb you do not have (cannot): its cap over you, dotted, shaking once, "not
// yet". Packet B1.
import { STRENGTH } from '../place.js';
import { CAPS } from '../../../api/contract.js';

const CANNOT = 1.5; // s

export function create(glass) {
  const { kit, link } = glass;
  const row = () => {
    const node = glass.root.appendChild(kit.el('div', 'b-at b-off'));
    Object.assign(node.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)' });
    return node;
  };
  const tag = row(), not = row();
  const cap = kit.cap('open', { size: 40 }), name = kit.pill('');
  tag.append(cap, name);
  let near = null, lastNear = null, lesson = null, card = null, film = null, title = null, curtain = null, dark = null;
  let cannot = null, clock = 0, size = [0, 0], notSize = [0, 0], written = null, sizes = null;
  const fit = node => { const [w, h] = kit.measure(node); return [w + 1, h]; }; // whole pixels: a part of one less would wrap it

  link.on('near', m => { near = m; if (m) lastNear = m; });
  link.on('lesson', m => { lesson = m; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) lastNear = null; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('cannot', m => {
    const key = CAPS.includes(m.what) ? kit.cap(m.what, { size: 40, state: 'notyet' }) : null;
    not.replaceChildren(...[key, kit.pill(m.text || kit.word('notYet'))].filter(Boolean));
    notSize = fit(not);
    cannot = { until: clock + CANNOT, key, shaken: false };
  });

  const teaching = () => lesson?.intent === 'open' && lesson.by === 'nobody';
  const shut = () => card || film || title || curtain || glass.quiet || (dark?.why === 'drill' && dark.to > 0);
  const what = () => near ?? (teaching() ? lastNear : null);
  const goldElsewhere = () => [...glass.root.querySelectorAll('[data-gold]')].some(n => !n.closest('.b-off'));

  return {
    wants() {
      if (shut()) return [];
      const wants = [], it = what();
      if (it) {
        if (written !== it.name || sizes !== glass.sizes()) {
          written = it.name;
          sizes = glass.sizes();
          name.textContent = it.name;
          name.hidden = !it.name;
          size = fit(tag);
        }
        // today's game names no thing yet (its near has ref ''), and one behind you has no place: the cap hangs over you.
        // The lesson's cap is for what you walked away from: over you it would offer a talk that is not there
        const p = it.ref ? link.where(it.ref) : null, seen = Boolean(p && !p.out && p.ahead !== false);
        if (near || seen) wants.push({ id: 'near', side: 'world', how: 'over', ref: seen ? it.ref : 'you', w: size[0], h: size[1], strength: STRENGTH.door });
      }
      if (cannot && clock < cannot.until) wants.push({ id: 'cannot', side: 'world', how: 'over', ref: 'you', w: notSize[0], h: notSize[1], strength: STRENGTH.door });
      return wants;
    },
    put(boxes) {
      kit.at(tag, boxes.near ?? null);
      kit.at(not, boxes.cannot ?? null);
      if (boxes.cannot && cannot && !cannot.shaken && cannot.key) { kit.shake(cannot.key); cannot.shaken = true; }
    },
    frame(t) {
      clock = t;
      // calm while nothing behind it can be paid for, and while the story is still being told (J2, F1-5)
      const calm = what()?.poor || (!teaching() && glass.get('strip')?.reading);
      if (!tag.classList.contains('b-off')) kit.state(cap, !calm && (teaching() || !goldElsewhere()) ? 'now' : 'plain');
    },
    probe: () => ({}),
    size() { written = null; },
    end() { tag.remove(); not.remove(); },
  };
}
