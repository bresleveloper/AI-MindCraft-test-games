// WHO HAS NOTICED YOU (docs/visual-comm/plan-b.md 5.15): a glow at the edge on their side in their colour, their mark in a
// ring that fills as their warning runs, and two or three words under the worst and nearest one. A hit flashes that edge
// (in calm mode a steady line). And the lights knocked out of you: "Take them back: 7" with a clock, in B1's panel.
// The words are the game's own (ui.json, island.edge). Packet B5.
import { STRENGTH } from '../place.js';

const URGENT = { notice: 1, warn: 2, act: 3 }, MOST = 3, FLASH = .6, STEADY = 1; // at once · s of a hit
const KINDS = { wardens: 'eye', strays: 'thief', socks: 'seller' };              // where the kind is not said
const RGB = { wardens: '238,242,255', strays: '184,245,60', socks: '255,155,214' };
const GLOW = { notice: .24, warn: .38, act: .52 };
const INTO = { right: 'to left', left: 'to right', ahead: 'to bottom', behind: 'to top' }; // the glow fades inwards
const MARKS = { // as today's set draws them
  wardens: '<rect x="-15" y="-15" width="30" height="30" rx="4"/><path class="cut" d="M-10 0Q0 -10 10 0Q0 10 -10 0Z"/><circle r="3.4"/>',
  strays: '<path d="M0 -18L18 13H-18Z"/><rect class="cut" x="-6" y="-1" width="12" height="10" rx="1.5"/><path class="line" d="M-3.8 -1V-5A3.8 3.8 0 0 1 3.8 -5V-3.6"/>',
  socks: '<circle r="16"/><circle class="cut" cx="-5.5" cy="-4" r="2.2"/><circle class="cut" cx="5.5" cy="-4" r="2.2"/><path class="line" d="M-8 3Q0 12 8 3"/>',
};
const CLOCK = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const flat = at => (at.length > 2 ? [at[0], at[2]] : at);
// the way to a point from where you stand and look, as today's set tells it: 0 ahead, a quarter turn on your right
const bearing = (you, [x, z]) => Math.atan2((x - you.x) * Math.cos(you.yaw) - (z - you.z) * Math.sin(you.yaw), -(x - you.x) * Math.sin(you.yaw) - (z - you.z) * Math.cos(you.yaw));
const sideOf = a => (Math.abs(Math.sin(a)) >= Math.abs(Math.cos(a)) ? (Math.sin(a) > 0 ? 'right' : 'left') : Math.cos(a) > 0 ? 'ahead' : 'behind');

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  let watch = null, spill = null, spills = 0, clock = null, content = null, hit = null;
  let title = null, curtain = null, dark = null, list = [];

  const hidden = () => title || curtain || glass.quiet || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));
  const overlay = () => {
    const node = el('div', '');
    Object.assign(node.style, { position: 'absolute', inset: '0', pointerEvents: 'none', display: 'none' });
    glass.root.prepend(node); // under all else
    return node;
  };
  const circle = (more, colour) => {
    const node = kit.svg('circle', { r: 24, fill: 'none', 'stroke-width': 5, ...more });
    node.style.stroke = colour;
    return node;
  };

  const slots = Array.from({ length: MOST }, () => {
    const node = glass.root.appendChild(el('div', 'b-at b-off'));
    Object.assign(node.style, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'calc(var(--b-u) * 6px)' });
    const ring = kit.svg('svg', { viewBox: '-30 -30 60 60', 'aria-hidden': 'true' });
    Object.assign(ring.style, { width: 'max(40px, calc(var(--b-u) * 68px))', height: 'max(40px, calc(var(--b-u) * 68px))', direction: 'ltr' });
    const mark = kit.svg('g', { transform: 'scale(.82)' }), fill = circle({ transform: 'rotate(-90)' }, 'currentColor');
    const back = kit.svg('circle', { r: 29 });
    back.style.fill = 'var(--b-calm)';
    ring.append(back, circle({}, 'var(--b-calm-edge)'), fill, mark);
    const word = kit.panel();
    word.classList.add('b-M');
    Object.assign(word.style, { padding: '0 calc(var(--b-u) * 14px)', whiteSpace: 'nowrap' });
    node.append(ring, word);
    return { node, ring, fill, mark, word, glow: overlay(), shown: '', size: [0, 0], side: null };
  });
  const flash = overlay();

  function draw(slot, one, first) {
    const kind = one.kind ?? KINDS[one.who] ?? 'eye', said = first ? glass.game.ui?.island?.edge?.[kind]?.[one.state] ?? '' : '';
    const sum = `${one.who}|${one.state}|${said}|${glass.sizes().W}`;
    if (sum !== slot.shown) {
      slot.shown = sum;
      slot.ring.style.color = `rgb(${RGB[one.who]})`;
      slot.mark.innerHTML = MARKS[one.who] ?? '';
      slot.mark.style.fill = `rgb(${RGB[one.who]})`;
      for (const cut of slot.mark.querySelectorAll('.cut')) cut.style.fill = 'var(--b-night)';
      for (const line of slot.mark.querySelectorAll('.line')) Object.assign(line.style, { fill: 'none', stroke: 'var(--b-night)', strokeWidth: '2.4' });
      slot.word.textContent = said;
      slot.word.style.display = said ? '' : 'none';
      kit.rim(slot.word, `rgb(${RGB[one.who]})`);
      const [w, h] = kit.measure(slot.node);
      slot.size = [w + 1, h]; // whole pixels: one less would wrap it
    }
    slot.fill.style.strokeDasharray = `${(Math.max(0, Math.min(1, one.share)) * 2 * Math.PI * 24).toFixed(1)} 999`;
  }

  function order() {
    const you = link.you(), far = one => { const [x, z] = flat(one.at); return you ? Math.hypot(x - you.x, z - you.z) : 0; };
    return (watch ?? []).filter(one => one.at && URGENT[one.state])
      .sort((a, b) => URGENT[b.state] - URGENT[a.state] || far(a) - far(b)).slice(0, MOST);
  }

  link.on('watch', () => { watch = link.now('watch'); }); // what is true now: this part comes late
  link.on('title', m => { title = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('hit', m => {
    const you = link.you();
    hit = { side: m.at && you ? sideOf(bearing(you, flat(m.at))) : 'behind', rgb: RGB[m.who] ?? RGB.wardens, left: glass.calm ? STEADY : FLASH };
    Object.assign(flash.style, glass.calm ? { background: '', boxShadow: `inset ${{ right: '-8px 0', left: '8px 0', ahead: '0 8px', behind: '0 -8px' }[hit.side]} 0 0 rgb(${hit.rgb})`, opacity: '1' }
      : { boxShadow: '', background: `linear-gradient(${INTO[hit.side]}, rgba(${hit.rgb},.75), rgba(${hit.rgb},0) 22%)`, opacity: '0' });
    if (!glass.calm) flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLASH * 1000, easing: 'ease-in' });
  });
  link.on('spill', m => {
    if (m && (!spill || m.n > spill.n || m.left > spill.left)) spills++; // another hit
    spill = m;
    if (!m?.left) content = null;
    else {
      const left = Math.max(0, Math.ceil(m.time - 1e-6)), text = CLOCK(left);
      if (clock?.textContent.length !== text.length) clock = el('b', 'b-M', text);
      else clock.textContent = text;
      clock.style.fontVariantNumeric = 'tabular-nums';
      clock.classList.toggle('b-red', left <= 5);
      content = { text: (glass.words('isle').watch?.spill ?? '').replace('{n}', m.left), after: clock, key: `spill ${spills}` };
    }
    const panel = glass.get('panel'); // last in the queue, so over a job that stands there
    panel?.set('spill', null);
    panel?.set('spill', content);
  });

  return {
    wants() {
      list = hidden() ? [] : order();
      const S = glass.sizes(), you = link.you(), rtl = glass.dir === 'rtl', wants = [];
      list.forEach((one, i) => {
        const slot = slots[i];
        draw(slot, one, i === 0);
        const a = you ? bearing(you, flat(one.at)) : 0, side = sideOf(a), [w, h] = slot.size;
        slot.side = side;
        const where = side === 'ahead' ? { side: 'middle', y: Math.round(S.H * .27) }
          : side === 'behind' ? { side: 'bottom', foot: S.foot }
            // left and right are where they are, not how one reads: never mirrored
            : { side: (side === 'left') !== rtl ? 'start' : 'end', y: Math.round(S.H * (.5 - Math.cos(a) * .3) - h / 2) };
        wants.push({ id: `watch:${i}`, ...where, w, h, strength: STRENGTH.strip });
      });
      return wants;
    },
    put(boxes) { slots.forEach((slot, i) => kit.at(slot.node, boxes[`watch:${i}`] ?? null)); },
    frame(t, dt) {
      const off = hidden() || glass.hidden;
      slots.forEach((slot, i) => {
        const one = off ? null : list[i];
        slot.glow.style.display = one ? '' : 'none';
        if (!one) return;
        const background = `linear-gradient(${INTO[slot.side]}, rgba(${RGB[one.who]},${GLOW[one.state]}), rgba(${RGB[one.who]},0) 16%)`;
        if (slot.glow.dataset.look !== background) slot.glow.style.background = slot.glow.dataset.look = background;
      });
      if (hit) hit.left -= dt;
      if (hit && hit.left <= 0) hit = null;
      flash.style.display = hit && !off ? '' : 'none';
      if (content) glass.get('panel')?.set('spill', content);
    },
    probe: () => ({}),
    size() { for (const slot of slots) slot.shown = ''; },
    end() {
      glass.get('panel')?.set('spill', null);
      for (const slot of slots) { slot.node.remove(); slot.glow.remove(); }
      flash.remove();
    },
  };
}
