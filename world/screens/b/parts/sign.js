// THE GOLD SIGN (docs/visual-comm/plan-b.md 5.4, 5.9): over the goal its short name and the metres; out of the picture the
// same at that edge, its point towards the goal. While a gold panel is up it is dark with gold letters, so that one thing is
// gold. Nearer than 12 m: the name alone; somebody or something to open there: its [Enter] takes the sign's place (near.js).
// A night shade lies round the gold one: without it the sign does not stand out from the dusk sky (check/b.mjs, "first").
// While somebody waits for a lap from you (goal.lap), it stands ahead of you round the wall, with the share you have run
// and a small round track that fills (5.12; J2, F1-7).
// Packet B1.
import { STRENGTH } from '../place.js';

const NEAR = 12; // m
const SHADE = `drop-shadow(0 0 calc(var(--b-u) * 6px) var(--b-gold-glow))${' drop-shadow(0 0 calc(var(--b-u) * 24px) var(--b-night))'.repeat(4)}`;

export function create(glass) {
  const { kit, link } = glass;
  const holder = glass.root.appendChild(kit.el('div', 'b-at b-off')); // the plate keeps its own position in it
  const plate = holder.appendChild(kit.plate({ text: ' ', far: ' ' }));
  holder.style.willChange = 'transform'; // it follows the goal: the shade is not painted anew for that
  holder.style.zIndex = '-1'; // under your numbers and the rest: its shade darkens the world, not them
  const name = plate.querySelector('.b-plate__text'), far = plate.querySelector('.b-plate__far');
  const RING = { cx: 12, cy: 12, r: 9, fill: 'none', stroke: 'currentColor', 'stroke-width': 4 };
  const run = kit.svg('circle', { ...RING, transform: 'rotate(-90 12 12)' });
  const track = kit.svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, kit.svg('circle', { ...RING, opacity: .25 }), run);
  Object.assign(track.style, { width: 'calc(var(--b-u) * 30px)', height: 'calc(var(--b-u) * 30px)', flex: 'none' });
  plate.querySelector('.b-plate__in').append(track);
  let goal = null, near = null, card = null, film = null, title = null, curtain = null, desk = null, dark = null;
  let key = '', point = 'down', down = [0, 0], side = [0, 0], tone = null, metres = null, box = null;

  link.on('goal', m => { if (m?.id !== goal?.id) metres = null; goal = m; });
  link.on('near', m => { near = m; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('desk', m => { desk = m; });
  link.on('dark', m => { dark = m; });

  const sheet = () => [...glass.root.querySelectorAll('.b-sheet')].some(n => n.getClientRects().length && !n.closest('.b-off'));
  const feet = () => Boolean(film && goal?.id?.startsWith('show:')) && !sheet(); // the film waits for you (game/goal.js)
  const shut = () => card || title || curtain || desk || ((film || glass.quiet) && !feet()) || (dark?.why === 'drill' && dark.to > 0);
  const goldPanelUp = () => [...glass.root.querySelectorAll('.b-panel[data-gold]')].some(n => !n.closest('.b-off'));

  // is what [Enter] would open the goal itself? Then its own [Enter] says it (near.js), and the sign would say it twice.
  // Never for the lights or the lap: they are the goal, whoever the line is about (J2, F1-5, F1-7)
  function there(p) {
    if (!near || goal.lights || goal.lap !== undefined) return false;
    if (!near.ref) return p.metres < 6; // today's game says only that something opens here: at the goal, that is it
    const who = near.ref.split(':')[1];
    if (who && goal.id.split('|')[0].split(':').includes(who)) return true;
    const q = p.metres < NEAR ? link.where(near.ref) : null;
    return Boolean(q && q.ahead !== false && Math.hypot(p.x - q.x, p.y - q.y) < (p.r ?? 0) + (q.r ?? 0) + 60 * glass.u());
  }

  function measure(text, distance, to) {
    name.textContent = text;
    far.textContent = distance;
    name.hidden = !text;
    far.hidden = !distance;
    track.style.display = goal.lap === undefined ? 'none' : '';
    const S = glass.sizes();
    down = kit.sizePlate(plate, S, { point: 'down', tone: to });
    side = kit.sizePlate(plate, S, { point: point === 'down' ? 'right' : point });
    kit.sizePlate(plate, S, { point });
    plate.style.filter = to === 'gold' ? SHADE : ''; // the dark one has none (kit.css)
    if (to === 'gold' && tone === 'dark' && !glass.calm && !holder.classList.contains('b-off')) { // it fills with gold
      holder.animate([{ scale: 1.18 }, { scale: 1 }], { duration: 350, easing: 'ease-out' });
    }
    tone = to;
  }

  function wants() {
    const p = goal?.at && !shut() ? link.where('goal') : null;
    if (!p || there(p)) return [];
    if (metres === null || Math.abs(p.metres - metres) >= 1) metres = Math.round(p.metres);
    const walk = glass.words('walk'), text = goal.sign ?? '';
    const distance = goal.lap !== undefined ? (walk.share ?? '{n}%').replace('{n}', Math.round(100 * goal.lap))
      : p.metres >= NEAR ? (walk.metres ?? '{m}').replace('{m}', metres) : '';
    if (!text && !distance) return [];
    if (goal.lap !== undefined) run.setAttribute('stroke-dasharray', `${(goal.lap * 56.55).toFixed(1)} 57`);
    const to = goldPanelUp() ? 'dark' : 'gold', S = glass.sizes(), now = `${text}|${distance}|${to}|${goal.lap === undefined}|${S.W}x${S.H}`;
    if (now !== key) { key = now; measure(text, distance, to); }
    return [{ id: 'sign', side: 'world', how: 'sign', ref: 'goal', w: down[0], h: down[1], edge: side, strength: STRENGTH.gold }];
  }

  glass.offer('sign', { get box() { return holder.classList.contains('b-off') ? null : box; } }); // where the panel flies to

  return {
    wants,
    put(boxes) {
      box = boxes.sign ?? null;
      if (box?.point && box.point !== point) {
        point = box.point;
        kit.sizePlate(plate, glass.sizes(), { point });
      }
      kit.at(holder, box);
    },
    frame() {},
    probe: () => (box && goal ? { sign: { text: goal.sign ?? '', metres: far.hidden || goal.lap !== undefined ? null : metres, edge: point !== 'down', box: [...box] } } : {}),
    size() { key = ''; },
    end() { holder.remove(); },
  };
}
