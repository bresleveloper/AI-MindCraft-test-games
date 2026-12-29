// OUTSIDE (docs/visual-comm/plan-b.md 5.16): you are a robot, and the glass is its eye. The talks are the talk's, the feet
// the sign's, the black and the flashes dark.js's. Here, of the state `out`:
//   the eye's thin boxes with names round people and things (gold: the one that matters)
//   [Enter] over whoever has something to say at the party: gold over the one you face
//   the things you had wrong, at your side, 6 s
//   the white rim of a picture while the photo is taken, and the picture flying into its frame
//   the last look: the picture alone, its line written under it like on a photo. Under a card or the end it is the whole
//   glass, so that the words lie on it
// In the first two beats (dark, boot) the glass is a machine's: the answers are mint. Packet B6.
import { STRENGTH } from '../place.js';
import { COLOURS } from '../kit.js';

const WRONG = 6, GARAGE = 6, SOON = 1.5, SWAP = 6.5; // s
const MINT = '#8FF5E1', LITTLE = '#FFE3A8';

const CSS = `
.b-glass.b-machine .b-answer { --b-rim: rgba(143,245,225,.85); }
.b-glass.b-machine .b-answer .b-cap { color: var(--b-mint); background: linear-gradient(180deg, #15375C, #0B2140); border-color: var(--b-mint); --b-rim: var(--b-mint); box-shadow: 0 calc(var(--b-cap) * .1) 0 var(--b-night); }
.b-glass.b-machine .b-riser path { stroke: var(--b-mint); }
.b-out__eye { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
.b-out__eye text { font-family: Bahnschrift, 'Segoe UI', sans-serif; font-weight: 700; font-size: max(16px, calc(var(--b-u) * 19px)); letter-spacing: .05em; fill: #04121F; }
.b-glass[dir="rtl"] .b-out__eye text { font-family: Rubik, 'Segoe UI', sans-serif; letter-spacing: 0; }
.b-out__rim { position: absolute; inset: 0; pointer-events: none; border: max(10px, calc(var(--b-u) * 22px)) solid rgba(255,255,255,.93); }
.b-out__view { position: absolute; inset: 0; z-index: -1; will-change: transform; background: radial-gradient(120% 90% at 40% 34%, #1B2250, #0C1130 45%, #05061A); } /* will-change: what is over it keeps its letters grey-edged */
.b-out__photo { position: absolute; display: flex; flex-direction: column; background: #F4F7FF; border-radius: calc(var(--b-u) * 10px); box-shadow: 0 0 calc(var(--b-u) * 70px) rgba(200,222,255,.35); }
.b-out__pics { position: relative; flex: none; overflow: hidden; border-radius: calc(var(--b-u) * 4px); background: #05061A; }
.b-out__pics > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.b-out__pics > img.b-out__second { opacity: 0; transition: opacity 1s; }
.b-calm .b-out__pics > img.b-out__second { transition: none; }
.b-out__clock { position: absolute; inset-inline-start: calc(var(--b-u) * 14px); top: calc(var(--b-u) * 14px); padding: .1em .55em; border-radius: calc(var(--b-u) * 6px); background: #F4F7FF; color: var(--b-ink); font-size: var(--b-S); font-weight: 700; direction: ltr; }
.b-out__caption { flex: none; min-height: max(24px, calc(var(--b-u) * 56px)); padding: .3em .8em .4em; color: var(--b-ink); font-size: var(--b-M); line-height: 1.3; font-weight: 700; text-align: center; text-wrap: balance; }
.b-out__little { position: absolute; inset-inline-end: 6%; bottom: 5%; width: max(16px, calc(var(--b-u) * 34px)); height: max(24px, calc(var(--b-u) * 52px)); border-radius: 48% 48% 44% 44%; background: #05060F; box-shadow: 0 0 0 1px rgba(255,255,255,.4), 0 0 calc(var(--b-u) * 20px) rgba(220,232,255,.5); transition: transform 2.6s cubic-bezier(.3,0,.2,1); }
.b-out__little::after { content: ''; position: absolute; left: 35%; top: 30%; width: 30%; height: 20%; border-radius: 50%; background: var(--glow); box-shadow: 0 0 calc(var(--b-u) * 12px) calc(var(--b-u) * 4px) var(--glow); }
.b-out__little.b-near { transform: translate(-6vw, -8vh) scale(1.8); }
.b-glass[dir="rtl"] .b-out__little.b-near { transform: translate(6vw, -8vh) scale(1.8); }
.b-calm .b-out__little { transition: none; }
.b-out__view.b-full .b-out__photo { left: 0 !important; top: 0 !important; width: 100% !important; height: 100% !important; padding: 0 !important; background: none; border-radius: 0; box-shadow: none; }
.b-out__view.b-full .b-out__pics { width: 100% !important; height: 100% !important; border-radius: 0; }
.b-out__view.b-full :is(.b-out__caption, .b-out__little, .b-out__clock) { display: none; }
.b-out__wrong { display: flex; flex-direction: column; gap: calc(var(--b-u) * 6px); padding: calc(var(--b-u) * 14px) calc(var(--b-u) * 22px) calc(var(--b-u) * 16px); }
.b-out__wrong s { display: block; }
`;

// The boxes are <rect>s, not paths: a path with curves over the whole glass costs 120 MB of card memory (the card draws it
// multisampled), a rounded <rect> costs nothing (check/speed.mjs, the outside world)
const place = (node, x, y, width, height, rx) => { for (const [k, v] of Object.entries({ x, y, width, height, rx })) node.setAttribute(k, v); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function create(glass) {
  const { kit, link } = glass, el = kit.el, svg = kit.svg;
  const sheet = el('style', '', CSS);
  const eye = svg('svg', { class: 'b-out__eye', 'data-full': '', 'aria-hidden': 'true' }), rim = el('div', 'b-out__rim b-off');
  const lines = svg('g', {}), names = svg('g', {}); // every name over every box, so that no box runs through a name
  eye.append(lines, names);
  // the picture: two of them that take turns in one frame, the time of day of each, your little one at the glass
  const first = el('img'), second = el('img', 'b-out__second'), time = el('span', 'b-out__clock'), little = el('i', 'b-out__little');
  for (const img of [first, second]) {
    img.alt = '';
    img.dataset.bCheckPicture = ''; // a photograph of the world, not the gold of the glass (check/b.mjs)
  }
  const pics = el('div', 'b-out__pics', first, second, time, little), caption = el('p', 'b-out__caption');
  const photo = el('div', 'b-out__photo', pics, caption), view = el('div', 'b-out__view b-off', photo);
  const wrong = kit.panel();
  wrong.classList.add('b-out__wrong', 'b-at', 'b-off');
  glass.root.prepend(sheet, view, eye, rim); // under the cards and whatever else is on the glass
  glass.root.append(wrong);

  let state = null, card = null, clock = 0, framed = '', since = null, later = null, clocks = null;
  let wrongKey = '', wrongUntil = null, wrongSize = [0, 0];
  const boxes = new Map();   // ref → { g (the box), n (its name), edge, halo, tag, text, data, tw }
  const talkers = new Map(); // ref → { holder, cap, ready, echo, size }

  // ---- the boxes of your eye ----
  function mark(list) {
    const keep = new Set();
    for (const b of list) {
      keep.add(b.ref);
      let one = boxes.get(b.ref);
      if (!one) {
        const halo = svg('rect', { fill: 'none', stroke: 'rgba(2,8,24,.5)', 'stroke-width': 5 }), edge = svg('rect', { fill: 'none', 'stroke-width': 2 });
        const tag = svg('rect'), text = svg('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' });
        const g = svg('g', {}, halo, edge), n = svg('g', {}, tag, text);
        lines.append(g);
        names.append(n);
        boxes.set(b.ref, one = { g, n, halo, edge, tag, text, tw: 0 });
        for (const part of [g, n]) {
          part.style.transition = 'opacity .2s';
          if (!glass.calm) part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' });
        }
      }
      one.data = b;
      if (one.text.textContent !== b.label) {
        one.text.textContent = b.label;
        one.tw = 0;
      }
      const colour = b.gold ? COLOURS.gold : MINT;
      one.edge.setAttribute('stroke', colour);
      one.tag.setAttribute('fill', colour);
    }
    for (const [ref, one] of boxes) if (!keep.has(ref)) {
      boxes.delete(ref);
      one.g.style.opacity = one.n.style.opacity = '0';
      setTimeout(() => { one.g.remove(); one.n.remove(); }, 250);
    }
  }
  const labelSize = () => Math.max(16, 19 * glass.u()) * 1.4;
  // where each is now; a label under a bubble, an answer or a panel steps out, as the names of the world do. A label over
  // another one (or over an [Enter]) goes on top of it, or under it if it stands under its box: the gold ones first
  function placeBoxes() {
    if (!boxes.size) return;
    const S = glass.sizes(), lh = Math.round(labelSize());
    const rects = nodes => nodes.filter(n => n.getClientRects().length && !n.closest('.b-off')).map(n => n.getBoundingClientRect());
    const over = rects([...glass.root.querySelectorAll('.b-bubble, .b-answer, .b-panel')]);
    const taken = rects([...talkers.values()].map(t => t.holder));
    const meet = (list, x, y, w, h) => list.find(r => x < r.right && r.left < x + w && y < r.bottom && r.top < y + h);
    for (const [ref, one] of [...boxes].sort((a, b) => Boolean(b[1].data.gold) - Boolean(a[1].data.gold))) {
      const at = link.where(ref);
      const seen = at && at.ahead !== false && !at.out;
      one.g.style.visibility = one.n.style.visibility = seen ? '' : 'hidden';
      if (!seen) continue;
      const w = at.w ?? 2 * at.r, h = Math.max(14, at.h ?? 2 * at.r), x = Math.round(at.x - w / 2), y = Math.round(at.y - h / 2);
      for (const node of [one.edge, one.halo]) place(node, x, y, Math.round(w), Math.round(h), 6);
      one.tw ||= Math.ceil(one.text.getComputedTextLength()) + Math.round(lh * .7);
      const lx = Math.round(clamp(at.x - one.tw / 2, 2, S.W - one.tw - 2));
      let ly = Math.round(clamp(one.data.below ? y + h + 3 : y - lh - 3, 2, S.H - lh - 2)), hit;
      for (let i = 0; i < 3 && (hit = meet(taken, lx, ly, one.tw, lh)); i++) ly = Math.round(one.data.below ? hit.bottom + 2 : hit.top - lh - 2);
      place(one.tag, lx, ly, one.tw, lh, 4);
      one.text.setAttribute('x', String(lx + one.tw / 2));
      one.text.setAttribute('y', String(ly + lh / 2));
      const hide = meet(taken, lx, ly, one.tw, lh) || ly < 0 || ly + lh > S.H || meet(over, lx, ly, one.tw, lh);
      one.tag.style.visibility = one.text.style.visibility = hide ? 'hidden' : '';
      if (!hide) taken.push({ left: lx, top: ly, right: lx + one.tw, bottom: ly + lh });
    }
  }

  // ---- who has something to say: [Enter] over the head. Only the one you face can be pressed ----
  function talk(list) {
    const keep = new Set();
    for (const t of list) {
      keep.add(t.ref);
      let one = talkers.get(t.ref);
      if (!one) {
        const holder = el('div', 'b-at b-off');
        glass.root.append(holder);
        talkers.set(t.ref, one = { holder, size: [0, 0] });
      }
      const how = t.ready ? 'now' : t.echo ? 'echo' : 'far';
      if (one.how !== how) {
        one.how = how;
        one.ready = t.ready;
        const cap = kit.cap('open', { size: 'small', state: t.ready ? 'now' : 'notyet' });
        if (!t.ready) { // dotted: not from here. No key of the board belongs to it yet (echo: a spot, not a person)
          delete cap.dataset.cap;
          Object.assign(cap.style, { pointerEvents: 'none', color: t.echo ? 'var(--b-mint)' : 'var(--b-white)', borderColor: t.echo ? 'var(--b-mint)' : '', background: 'rgba(5,12,34,.82)' });
        }
        one.holder.replaceChildren(cap);
        one.size = kit.measure(one.holder);
      }
    }
    for (const [ref, one] of talkers) if (!keep.has(ref)) {
      talkers.delete(ref);
      one.holder.remove();
    }
  }

  // ---- the things you had wrong: the newest, the old thought struck through and what is so ----
  function had(w) {
    const key = w?.lines.length ? JSON.stringify(w) : '';
    if (key === wrongKey) return;
    wrongKey = key;
    wrongUntil = null;
    if (!key) return;
    const line = w.lines.at(-1), arrow = kit.icon('arrow');
    Object.assign(arrow.style, { display: 'inline-block', verticalAlign: '-.15em', marginInlineEnd: '.35em', rotate: glass.dir === 'rtl' ? '180deg' : '0deg', color: 'var(--b-mint)' });
    wrong.replaceChildren(el('div', 'b-S b-mint', w.count ? `${w.title} (${w.count})` : w.title), el('s', 'b-S b-dim', line.was), el('div', 'b-S', arrow, line.is));
    measureWrong();
  }
  function measureWrong() {
    const width = glass.sizes().px(460, 320);
    wrong.style.width = `${width}px`;
    wrong.style.height = '';
    wrongSize = [width, wrong.offsetHeight];
  }

  // ---- the last look ----
  const address = p => p?.photo || (p?.still ? link.still(p.still) || new URL(`../../../assets/window/${p.still}.jpg`, import.meta.url).href : '');
  const put = (img, src) => { if (src && img.getAttribute('src') !== src) img.src = src; };
  function picture() {
    const want = state?.window ?? (state?.stayed ? { still: 'stayed-party' } : null);
    if (!want) {
      view.classList.add('b-off');
      since = later = clocks = null;
      second.removeAttribute('src');
      first.removeAttribute('src');
      framed = '';
      return;
    }
    const came = view.classList.contains('b-off');
    put(first, address(want));
    little.style.setProperty('--glow', `color-mix(in srgb, ${want.little ?? LITTLE} 55%, white)`);
    little.classList.toggle('b-near', Boolean(want.near));
    caption.textContent = want.caption ?? '';
    if (want.second) {
      put(second, address(want.second));
      clocks = want.second.clocks ?? null;
      later ??= clock;
    }
    view.classList.remove('b-off');
    frameUp();
    if (came) {
      since = clock;
      // the picture that was just taken flies into its frame
      if (want.photo && !glass.calm && !view.classList.contains('b-full')) {
        const r = photo.getBoundingClientRect(), k = Math.max(innerWidth / r.width, innerHeight / r.height);
        photo.animate([{ transform: `scale(${k})` }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.3,0,.2,1)' });
      }
    }
  }
  // the frame of the photo: as large as fits over the Esc line, in the shape of the picture. Under a card or under the
  // end card it is the whole glass
  function frameUp() {
    const full = Boolean(state?.stayed || state?.cue === 'end' || card);
    view.classList.toggle('b-full', full);
    const S = glass.sizes(), key = `${full} ${S.W}x${S.H} ${caption.textContent}`;
    if (key === framed) return;
    framed = key;
    if (full) return;
    const top = S.px(16), bottom = S.esc.y - S.gap, pad = S.px(14, 8);
    let w = Math.round(S.W * .86), h = Math.round(w * 9 / 16);
    for (let i = 0; i < 2; i++) { // the line under it takes its height first
      photo.style.width = `${w + 2 * pad}px`;
      const room = bottom - top - pad - caption.offsetHeight;
      h = Math.min(room, Math.round(S.W * .86 * 9 / 16));
      w = Math.min(Math.round(S.W * .86), Math.round(h * 16 / 9));
    }
    Object.assign(pics.style, { width: `${w}px`, height: `${h}px` });
    photo.style.padding = `${pad}px ${pad}px 0`;
    const height = pad + h + caption.offsetHeight;
    Object.assign(photo.style, { width: `${w + 2 * pad}px`, left: `${Math.round((S.W - w) / 2 - pad)}px`, top: `${Math.round(top + (bottom - top - height) / 2)}px` });
  }

  const ending = () => card?.kind === 'end'; // the end card has the glass: your eye has closed
  link.on('card', m => {
    card = m;
    if (state) frameUp();
  });
  link.on('out', s => {
    state = s;
    mark(s?.eye ?? []);
    talk(s?.talkers ?? []);
    had(s?.wrong ?? null);
    picture();
    rim.classList.toggle('b-off', s?.cue !== 'photo');
    glass.root.classList.toggle('b-machine', s?.cue === 'dark' || s?.cue === 'boot');
  });

  return {
    wants() {
      const S = glass.sizes(), list = [];
      if (ending()) return list;
      for (const [ref, one] of talkers) {
        const at = link.where(ref), r = at?.r ?? 0, h = at?.h ?? 2 * r;
        const lift = boxes.has(ref) ? Math.round(Math.max(0, h / 2 - r) + labelSize() + 2 * S.gap) : S.gap; // over the name in the eye's box
        list.push({ id: `talk:${ref}`, side: 'world', how: 'over', ref, w: one.size[0], h: one.size[1], gap: lift, strength: one.ready ? STRENGTH.sign : STRENGTH.door });
      }
      if (wrongKey && (wrongUntil === null || clock < wrongUntil)) list.push({ id: 'wrong', side: 'start', y: S.top, w: wrongSize[0], h: wrongSize[1], strength: STRENGTH.strip });
      return list;
    },
    put(at) {
      for (const [ref, one] of talkers) kit.at(one.holder, at[`talk:${ref}`] ?? null);
      kit.at(wrong, at.wrong ?? null);
      if (at.wrong) wrongUntil ??= clock + WRONG; // its 6 s count from when it stands there
    },
    frame(t) {
      clock = t;
      eye.style.visibility = glass.hidden || ending() ? 'hidden' : '';
      placeBoxes();
      if (view.classList.contains('b-off')) return;
      frameUp();
      // who stayed: the party, and after a while the garage, where the body with no head wears her jacket
      if (!state.window && state.stayed && !later && t - (since ??= t) >= GARAGE) {
        put(second, address({ still: 'stayed-garage' }));
        later = t;
      }
      // a second picture takes turns with the first, and comes soon; the time of day says that they are two
      const age = later !== null && second.getAttribute('src') ? t - later - SOON : -1, other = age < 0 ? 0 : 1 - Math.floor(age / SWAP) % 2;
      second.style.opacity = other ? '1' : '';
      time.textContent = clocks?.[other] ?? '';
      time.style.display = clocks ? '' : 'none';
    },
    probe: () => ({}),
    size() {
      framed = '';
      for (const one of boxes.values()) one.tw = 0;
      for (const one of talkers.values()) one.size = kit.measure(one.holder);
      if (wrongKey) measureWrong();
      if (state) frameUp();
    },
    end() {
      glass.root.classList.remove('b-machine');
      for (const one of talkers.values()) one.holder.remove();
      for (const node of [sheet, view, eye, rim, wrong]) node.remove();
    },
  };
}
