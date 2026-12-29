// ADVERTS STUCK TO YOU (docs/visual-comm/plan-b.md 5.15): up to three, askew, one under the map and two at the foot of
// your side. They are dirt on your screen (J2, F2-5): grubby paper, crooked, a corner peeling off, and the first says where
// they wash off (once: three times is too many words while walking). They are only read, and the rows under the map make room for them. The words are the game's own (ui.json,
// island.stickers). Packet B5.
import { STRENGTH } from '../place.js';

const MOST = 3, LEAN = [9, -12, -7], PEEL = 30; // degrees · px of the corner that peels at 1920
// grubby paper: three greasy marks on it
const DIRT = [['18%', '74%', 9, .3], ['72%', '20%', 6, .26], ['90%', '62%', 13, .18]]
  .map(([x, y, r, a]) => `radial-gradient(circle at ${x} ${y}, rgba(96,66,38,${a}) 0 calc(var(--b-u) * ${r}px), transparent calc(var(--b-u) * ${r + 3}px))`).join(', ');
// a sock, with its band and heel (viewBox 48 x 56)
const SOCK = '<path d="M13 3h17v24q0 3 3 6l9 8q6 7-1 13q-7 6-14-1l-11-11q-3-3-3-8z"/>'
  + '<path class="cut" d="M13 3h17v7H13zM13 16h17v6H13z"/><path class="cut" d="M31 31l9 8q4 4 4 7q-8 4-13-4q-3-5 0-11z"/>';

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  let hud = null, told = null, title = null, curtain = null, dark = null;
  let up = 0, sum = '';
  const cards = [], fresh = new Set();

  const words = () => glass.game.ui?.island?.stickers ?? {};
  const count = () => Math.min(MOST, told ?? hud?.stickers ?? 0);
  const hidden = () => title || curtain || glass.quiet || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));

  function make(i) {
    const inner = kit.panel(), cut = `calc(100% - var(--b-u) * ${PEEL}px)`;
    Object.assign(inner.style, {
      position: 'absolute', display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 12px)', width: 'max-content',
      // right: clear of the turned corner. The paper lets a little through, or its dark letters get gold colour fringes
      padding: `calc(var(--b-u) * 8px) calc(var(--b-u) * ${PEEL + 4}px) calc(var(--b-u) * 16px) calc(var(--b-u) * 16px)`, rotate: `${LEAN[i]}deg`,
      border: '2px solid var(--b-socks)', outline: 'none', borderRadius: '2px', color: '#2A1830', background: `${DIRT}, rgba(244,230,208,.97)`,
      clipPath: `polygon(0 0, 100% 0, 100% ${cut}, ${cut} 100%, 0 100%)`,
    });
    const flap = el('div', ''); // the corner, turned up
    Object.assign(flap.style, {
      position: 'absolute', right: '-1px', bottom: '-1px', width: `calc(var(--b-u) * ${PEEL}px)`, height: `calc(var(--b-u) * ${PEEL}px)`,
      background: 'linear-gradient(to bottom right, #FFFBF2, #CFB797 49%, transparent 50%)', boxShadow: '-3px -3px 6px -2px rgba(0,0,0,.35)',
    });
    const sock = kit.svg('svg', { viewBox: '0 0 48 56', 'aria-hidden': 'true' });
    sock.innerHTML = SOCK;
    Object.assign(sock.style, { width: 'calc(var(--b-u) * 40px)', height: 'calc(var(--b-u) * 46px)', fill: 'var(--b-socks)' });
    for (const cut of sock.querySelectorAll('.cut')) cut.style.fill = 'var(--b-white)';
    const text = el('div', '');
    inner.append(sock, text, flap);
    const outer = el('div', 'b-at b-off', inner);
    glass.root.append(outer);
    return { outer, inner, text, size: [0, 0] };
  }

  // the card's words, and the box that the askew card fills
  function measure(card, i) {
    const [shout = ''] = words().ads?.[i] ?? [], wash = !i && words().wash && el('div', 'b-S', words().wash);
    if (wash) wash.style.color = '#7A4A5E';
    card.text.replaceChildren(...[el('b', 'b-M', shout), wash].filter(Boolean));
    card.inner.style.maxWidth = `${glass.sizes().rows.w}px`;
    const a = Math.abs(LEAN[i]) * Math.PI / 180, w = card.inner.offsetWidth, h = card.inner.offsetHeight;
    card.size = [Math.ceil(w * Math.cos(a) + h * Math.sin(a)), Math.ceil(w * Math.sin(a) + h * Math.cos(a))];
    Object.assign(card.inner.style, { left: `${(card.size[0] - w) / 2}px`, top: `${(card.size[1] - h) / 2}px` });
  }

  function drop(card) {
    if (glass.calm) { card.outer.remove(); return; }
    card.outer.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -40px', opacity: 0 }], { duration: 500, easing: 'ease-in' }).onfinish = () => card.outer.remove();
  }

  // it is slapped on, when its turn comes
  function slap(card) {
    if (glass.calm) return;
    card.inner.style.opacity = '0';
    const show = () => { card.inner.style.opacity = ''; };
    glass.turns.ask({
      name: 'sticker', secs: .35, wait: 3, skip: show,
      go: () => { show(); card.inner.animate([{ scale: 1.35, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 300, easing: 'ease-out' }); },
    });
  }

  function draw() {
    const n = count(), S = glass.sizes(), now = `${n}|${S.W}x${S.H}`;
    if (now === sum) return;
    sum = now;
    while (cards.length > n) drop(cards.pop());
    fresh.forEach(i => { if (i >= n) fresh.delete(i); });
    while (cards.length < n) {
      fresh.add(cards.length);
      cards.push(make(cards.length));
    }
    cards.forEach(measure);
  }

  link.on('hud', () => { hud = link.now('hud'); }); // what is true now: a part that comes late hears old states again
  link.on('stickers', () => { told = link.now('stickers'); });
  link.on('title', m => { title = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  glass.offer('stickers', { get up() { return up > 0; } });

  return {
    wants() {
      if (hidden()) return [];
      draw();
      const S = glass.sizes();
      return cards.map((card, i) => ({
        id: `sticker:${i}`, ...(i ? { side: 'start', foot: true } : { side: 'end', y: S.rows.y }),
        w: card.size[0], h: card.size[1], strength: STRENGTH.rows + .5,
      }));
    },
    put(boxes) {
      up = 0;
      cards.forEach((card, i) => {
        const box = boxes[`sticker:${i}`] ?? null;
        kit.at(card.outer, box);
        if (!box) return;
        up++;
        if (fresh.delete(i)) slap(card);
      });
    },
    frame() {},
    probe: () => ({}),
    size() { sum = ''; },
    end() { for (const card of cards) card.outer.remove(); },
  };
}
