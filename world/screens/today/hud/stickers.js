// Over the picture: what a seller sticks on your screen (bible, section 10; plan, M2-5): up to three adverts of Mega
// Socks, off the middle and off what you read. The first says what they do (half of what you pick up is "a fee") and how
// to get rid of them (a port). Washed off, they peel and float away. From game/hud/stickers.js. SCREEN's file, with
// stickers.css.
//   create(root, data) → { set(n | { n } | null), update(dt) }
import { el, sheet } from './frame.js';
import { words } from './words.js';
import { markSvg } from './chart.js';

export const MOST = 3;
// where each sticks, % of the picture, and how it leans: right of you, left of you, low right. The radio keeps its corner,
// and the two panels of you and of the sides keep the low left
// the first also leaves the radio's column free, whatever the width: it is 18 em wide from the right
const SPOTS = [{ x: 'min(72%, calc(100% - 25em))', y: 46, lean: 6 }, { x: '17%', y: 43, lean: -8 }, { x: '86%', y: 76, lean: -3 }];
// a sock, striped, as an advert draws one
const SOCK = '<svg class="st-sock" viewBox="0 0 48 56" aria-hidden="true"><path class="sock" d="M13 3h17v24q0 3 3 6l9 8q6 7-1 13q-7 6-14-1l-11-11q-3-3-3-8z"/><path class="band" d="M13 3h17v7H13zM13 16h17v6H13z"/><path class="heel" d="M31 31l9 8q4 4 4 7q-8 4-13-4q-3-5 0-11z"/></svg>';

export const count = model => Math.max(0, Math.min(MOST, Math.floor(model?.n ?? model ?? 0) || 0));

export function create(root, data) {
  sheet('stickers');
  const say = words(data), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = el('div', 'stickers');
  root.append(layer);
  const stuck = []; // the nodes, in the order they came
  let want = 0;     // how many should stick: shown (or washed off) when you can see it
  const covered = () => /\b(reading|asking|sheeted|mirrored|ended|hidden)\b/.test(root.className) || Boolean(root.querySelector(':scope > .atlas:not([hidden]), :scope > .start'));

  function advert(i) {
    const [shout, sub] = say.stickers.ads[i % say.stickers.ads.length];
    const brand = el('div', 'st-brand');
    brand.innerHTML = markSvg('socks');
    brand.append(el('span', '', say.factions.socks.name));
    const picture = el('div', 'st-picture');
    picture.innerHTML = SOCK;
    const face = el('div', 'st-face', brand, picture, el('b', 'st-shout', shout), el('span', 'st-sub', sub), el('i', 'st-peel'));
    // the outer box stands at its spot; the inner one leans, and moves when it comes and goes
    const inner = el('div', 'st-body', face, i === 0 ? el('p', 'st-note', el('b', '', say.stickers.fee), el('span', '', say.stickers.wash)) : null);
    const node = el('div', `sticker s${i + 1}`, inner);
    const spot = SPOTS[i];
    node.style.left = spot.x;
    node.style.top = `${spot.y}%`;
    inner.style.rotate = `${spot.lean}deg`;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `${say.factions.socks.name}: ${shout} ${sub}. ${say.stickers.fee} ${say.stickers.wash}`);
    return node;
  }

  function slap(node) {
    if (calm.matches) return;
    node.firstElementChild.animate([{ opacity: 0, scale: 1.9, translate: '0 -18%' }, { opacity: 1, scale: .94, translate: '0 2%', offset: .7 }, { opacity: 1, scale: 1, translate: '0 0' }],
      { duration: 420, easing: 'cubic-bezier(.3, .9, .4, 1)' });
  }

  // washed: it peels off at the corner and floats away, smiling, with a few bubbles of soap
  function wash(node, wait) {
    if (calm.matches) return node.remove();
    for (let i = 0; i < 6; i++) {
      const bubble = el('i', 'st-bubble');
      bubble.style.left = `${8 + i * 17}%`;
      bubble.style.setProperty('--d', `${wait + i * 70}ms`);
      node.firstElementChild.append(bubble);
    }
    node.firstElementChild.animate([{ opacity: 1, translate: '0 0', scale: 1 }, { opacity: 1, translate: '1em -10%', scale: 1.04, offset: .25 }, { opacity: 0, translate: '4em -130%', scale: .8 }],
      { duration: 1400, delay: wait, easing: 'ease-in', fill: 'forwards' }).onfinish = () => node.remove();
  }

  function catchUp() {
    if (stuck.length === want || covered()) return;
    while (stuck.length < want) {
      const node = advert(stuck.length);
      stuck.push(node);
      layer.append(node);
      slap(node);
    }
    for (let i = 0; stuck.length > want; i++) wash(stuck.pop(), i * 180);
  }
  function set(model) {
    want = count(model);
    catchUp();
  }

  return { set, update: catchUp };
}
