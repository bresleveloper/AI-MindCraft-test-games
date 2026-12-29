// Over the picture: the edge of the picture (art direction, section 10; bible, section 10). Whoever has noticed you glows
// on the side of the picture they are on, with their side's mark in a ring that fills as their warning runs, a word for
// what is happening and, while there is time, how to get away: never colour alone. A hit flashes that side. While lights
// of yours roll, how many are still to take back and for how long. Nothing stands in the top middle (the giant), over
// the line low in the middle, or over a panel: a badge and its words step aside. From game/hud/edge.js. SCREEN's
// file, with edge.css.
//   create(root, data) → { set({ watch }), hit({ who, at }), spill(model), turn(x, z, yaw), update(dt), resize() }
//   watch: [{ at: [x, z], who: 'wardens'|'strays'|'socks', kind: 'eye'|'thief'|'seller', state: 'calm'|'notice'|'warn'|'act',
//   share: 0..1, id? }] (cast/watch.js, near()). spill: { n, left, time } while lights lie, then null
import { el, sheet } from './frame.js';
import { words } from './words.js';
import { markSvg } from './chart.js';

const MARGIN = 3.6;                       // em: from the border to the middle of a badge
const URGENT = { notice: 1, warn: 2, act: 3 };
const MOST = 3;                           // at once
const FADE = .35;                         // s
const RING = 2 * Math.PI * 20;            // the length of the warning ring (its radius is 20 in its drawing)
const KINDS = { wardens: 'eye', strays: 'thief', socks: 'seller' };
// what a badge keeps off
const PANELS = ['.isle-top > *', '.imap > *', '.you > *', '.isle-keys', '.caption', '.spill', '.hud-sprint', '.hud-banner', '.hud-cleared'].map(one => `:scope > ${one}`).join(', ');
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ---- pure: tested ----
// the way to (tx, tz) from where you stand and look: 0 ahead, +π/2 on your right, ±π behind
export function bearing(x, z, yaw, tx, tz) {
  const dx = tx - x, dz = tz - z;
  return Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw));
}
// where a badge for that way stands in a picture of w by h, m px in from its border: [x, y, hand]. The top and the
// bottom keep their middle clear, the sides keep clear of the corners; `hand` (-1 left, 1 right) is kept while the way
// is nearly straight ahead or behind, so that a badge does not jump from one half to the other
export function onEdge(a, w, h, m, hand = 0) {
  const ux = Math.sin(a), uy = -Math.cos(a);
  const t = Math.min((w / 2 - m) / (Math.abs(ux) || 1e-9), (h / 2 - m) / (Math.abs(uy) || 1e-9));
  let x = w / 2 + ux * t, y = h / 2 + uy * t;
  const to = Math.abs(ux) < .18 && hand ? hand : Math.sign(ux) || 1;
  if (Math.abs(x - w / 2) >= w / 2 - m - .5) y = x < w / 2 ? clamp(y, .34 * h, .63 * h) : clamp(y, .44 * h, .72 * h);
  else {
    const [clear, far] = y < h / 2 ? [.13, .24] : [.17, .23];
    const out = clamp(Math.abs(x - w / 2), clear * w, far * w);
    x = w / 2 + to * out;
  }
  return [x, y, to];
}
// a thing that reaches [left, up, right, down] px from its middle at [x, y], in a picture of w by h: moved as little as
// may be so that it lies on none of the panels [{ x0, y0, x1, y1 }]. On a side it slides up or down before it moves in;
// at the top or the foot, left or right before it moves in. With nowhere to go it stays
export function keptClear([x, y], [l, t, r, b], panels, w, h, pad = 6) {
  const under = (cx, cy) => panels.find(p => cx - l < p.x1 + pad && cx + r > p.x0 - pad && cy - t < p.y1 + pad && cy + b > p.y0 - pad);
  if (!under(x, y)) return [x, y];
  const side = x < .12 * w || x > .88 * w, cost = (cx, cy) => Math.hypot((cx - x) * (side ? 2.5 : 1), (cy - y) * (side ? 1 : 2.5));
  const stays = (cx, cy) => cx >= Math.min(l, x) && cx <= Math.max(w - r, x) && cy >= Math.min(t, y) && cy <= Math.max(h - b, y); // never further out than it was
  let best = null, least = Infinity, tried = [[x, y]];
  const seen = new Set();
  for (let step = 0; step < 3 && tried.length; step++) { // past one panel, and past the one behind it
    const next = [];
    for (const [cx, cy] of tried) {
      const p = under(cx, cy);
      for (const [nx, ny] of [[cx, p.y0 - pad - b], [cx, p.y1 + pad + t], [p.x0 - pad - r, cy], [p.x1 + pad + l, cy]]) {
        const key = `${Math.round(nx)},${Math.round(ny)}`;
        if (seen.has(key) || !stays(nx, ny)) continue;
        seen.add(key);
        if (under(nx, ny)) next.push([nx, ny]);
        else if (cost(nx, ny) < least) [best, least] = [[nx, ny], cost(nx, ny)];
      }
    }
    tried = next;
  }
  return best ?? [x, y];
}
// which of them are shown: the most urgent first, then the nearest
export function shownOf(watch, me = [0, 0], most = MOST) {
  const far = one => Math.hypot(one.at[0] - me[0], one.at[1] - me[1]);
  return (watch ?? []).filter(one => one?.at && URGENT[one.state])
    .sort((p, q) => URGENT[q.state] - URGENT[p.state] || far(p) - far(q)).slice(0, most);
}

export function create(root, data) {
  sheet('edge');
  const say = words(data), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = el('div', 'edgew'), flash = el('div', 'ew-flash'), big = el('b', 'ew-big');
  layer.append(flash, big);
  layer.setAttribute('aria-hidden', 'true');
  root.append(layer);

  const count = el('div', 'spill', el('b', 'title', say.spill.title), el('span', 'dots'), el('span', 'line', el('span', 'got'), el('span', 'left')), el('i', 'bar', el('i')));
  count.hidden = true;
  count.setAttribute('role', 'status');
  root.append(count);

  let me = null, slots = [], spilt = null, lit = 0, size = null, panels = [], read = 0;
  const resize = () => { size = null; read = 0; for (const slot of slots) slot.wide = 0; };
  // where the panels stand, asked four times a second while something stands at the edge
  function readPanels() {
    const base = layer.getBoundingClientRect();
    panels = [...root.querySelectorAll(PANELS)].map(node => node.getBoundingClientRect()).filter(box => box.width > 1 && box.height > 1)
      .map(box => ({ x0: box.left - base.left, y0: box.top - base.top, x1: box.right - base.left, y1: box.bottom - base.top }));
  }
  // the picture's width and height and a line's height, asked once and kept: asking makes the browser lay out again
  function picture() {
    if (size) return size;
    const w = layer.clientWidth, h = layer.clientHeight, em = parseFloat(getComputedStyle(layer).fontSize) || 20;
    if (w) size = { w, h, em };
    return { w, h, em };
  }

  function make(one) {
    const node = el('div', 'ew');
    const glow = el('i', 'ew-glow'), badge = el('div', 'ew-badge');
    badge.innerHTML = `<svg class="ew-ring" viewBox="0 0 44 44"><circle class="track" cx="22" cy="22" r="20"/><circle class="fill" cx="22" cy="22" r="20"/></svg>${markSvg(one.who)}<i class="ew-arrow"></i>`;
    const word = el('b', 'ew-word'), how = el('small', 'ew-how');
    badge.append(word, how);
    node.append(glow, badge);
    node.dataset.side = one.who;
    layer.insertBefore(node, flash);
    return { ...one, node, glow, badge, word, how, ring: badge.querySelector('.fill'), arrow: badge.querySelector('.ew-arrow'), a: null, hand: 0, gone: 0, age: 0, was: '', wide: 0, off: null };
  }

  function set(model) {
    // a side has one kind of watcher: where the kind is not said, it is that one
    const list = shownOf(model?.watch, me ? [me.x, me.z] : undefined).map(one => ({ ...one, kind: one.kind ?? KINDS[one.who] ?? 'eye' }));
    const free = new Set(slots);
    for (const one of list) {
      let slot = one.id !== undefined ? [...free].find(s => s.id === one.id) : null;
      if (!slot) { // the same one as before: the same side and kind, and near where it was
        let near = 25;
        for (const s of free) {
          if (s.who !== one.who || s.kind !== one.kind) continue;
          const d = Math.hypot(s.at[0] - one.at[0], s.at[1] - one.at[1]);
          if (d < near) [slot, near] = [s, d];
        }
      }
      if (slot) {
        free.delete(slot);
        Object.assign(slot, { at: one.at, state: one.state, share: one.share, gone: 0 });
      } else slots.push(make(one));
    }
    for (const slot of free) slot.gone ||= 1e-6; // it looks away: it fades out
  }

  function place(slot, dt, w, h, em) {
    const target = me ? bearing(me.x, me.z, me.yaw, slot.at[0], slot.at[1]) : slot.a ?? 0;
    if (slot.a === null || calm.matches) slot.a = target;
    else slot.a += Math.atan2(Math.sin(target - slot.a), Math.cos(target - slot.a)) * Math.min(1, dt * 14);
    const [x, y, hand] = onEdge(slot.a, w, h, MARGIN * em, slot.hand);
    slot.hand = hand;
    const low = y > h / 2, west = x < w * .2, east = x > w * .8;
    // the ring with its arrow, and the words under it (over it when low)
    const ring = 3 * em, wide = slot.wide, deep = (slot.how.textContent ? 5.7 : slot.word.textContent ? 3.9 : 0) * em, out = Math.max(ring, wide - 2.3 * em);
    const reach = [west ? ring : east ? out : Math.max(ring, wide / 2), low ? Math.max(ring, deep) : ring, west ? out : east ? ring : Math.max(ring, wide / 2), low ? ring : Math.max(ring, deep)];
    const [cx, cy] = keptClear([x, y], reach, panels, w, h);
    const ease = slot.off && !calm.matches ? Math.min(1, dt * 12) : 1, [ox, oy] = slot.off ?? [0, 0];
    slot.off = [ox + (cx - x - ox) * ease, oy + (cy - y - oy) * ease]; // it glides round a panel, it does not jump
    slot.badge.style.translate = `${(x + slot.off[0]).toFixed(1)}px ${(y + slot.off[1]).toFixed(1)}px`; // `translate`: its own scale does not move it
    // the glow sits on the border beside the badge
    const sides = Math.abs(x - w / 2) >= w / 2 - MARGIN * em - 1;
    slot.glow.style.translate = `${(sides ? (x < w / 2 ? 0 : w) : x).toFixed(1)}px ${(sides ? y : y < h / 2 ? 0 : h).toFixed(1)}px`;
    slot.arrow.style.rotate = `${slot.a.toFixed(3)}rad`;
    slot.node.classList.toggle('low', low);
    slot.node.classList.toggle('west', west);
    slot.node.classList.toggle('east', east);
  }

  function dress(slot) {
    const { state, kind } = slot, share = state === 'act' ? 1 : clamp(slot.share ?? 0, 0, 1);
    if (slot.was !== state) {
      slot.was = state;
      slot.node.dataset.state = state;
      slot.word.textContent = say.edge[kind]?.[state] ?? '';
      // how to get away while there is time; a thief that has taken something is to be run after
      slot.how.textContent = (state === 'warn' ? say.edge[kind]?.how : state === 'act' && say.edge[kind]?.chase) || '';
      slot.wide = 0;
    }
    slot.wide ||= Math.max(slot.word.offsetWidth, slot.how.offsetWidth); // asked once for these words (0 while not shown)
    slot.ring.style.strokeDashoffset = String(RING * (1 - share));
    const strength = state === 'notice' ? .34 : state === 'warn' ? .5 + .45 * share : .95;
    slot.glow.style.opacity = String(strength);
  }

  // a hit: the side it came from flashes, with a word for what got you
  function hit(model) {
    if (!model) return;
    const who = model.who ?? 'wardens', { w, h, em } = picture();
    const a = me && model.at ? bearing(me.x, me.z, me.yaw, ...model.at) : Math.PI;
    const [x, y] = onEdge(a, w, h, 10.5 * em); // further in than its badge
    const px = clamp(50 + 62 * Math.sin(a), 0, 100), py = clamp(50 - 62 * Math.cos(a), 0, 100);
    flash.dataset.side = big.dataset.side = who;
    flash.style.setProperty('--px', `${px.toFixed(0)}%`);
    flash.style.setProperty('--py', `${py.toFixed(0)}%`);
    big.textContent = say.edge.hit[who] ?? '';
    readPanels();
    const halfW = big.offsetWidth / 2, halfH = big.offsetHeight / 2, [bx, by] = keptClear([x, y], [halfW, halfH, halfW, halfH], panels, w, h);
    big.style.left = `${bx}px`;
    big.style.top = `${by}px`;
    flash.animate([{ opacity: 1 }, { opacity: .55, offset: .25 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
    big.animate(calm.matches
      ? [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }]
      : [{ opacity: 0, scale: 2 }, { opacity: 1, scale: 1, offset: .14 }, { opacity: 1, scale: 1, offset: .75 }, { opacity: 0, scale: 1 }], { duration: 1300 });
    lit = 1.3;
    big.dataset.on = '';
  }

  // the lights that roll: how many are yours again, and the time that is left
  function spill(model) {
    if (!model || !model.n) {
      if (spilt) spilt.over = spilt.over || 1e-6;
      return;
    }
    const fresh = !spilt || spilt.over || model.n !== spilt.n;
    spilt = { n: model.n, left: model.left ?? model.n, time: model.time ?? 5, span: fresh ? model.time ?? 5 : spilt.span, over: 0 };
    spilt.span = Math.max(spilt.span, spilt.time);
    count.hidden = false;
    const dots = count.querySelector('.dots');
    if (dots.children.length !== spilt.n) dots.replaceChildren(...Array.from({ length: spilt.n }, () => el('i')));
    const got = spilt.n - spilt.left;
    [...dots.children].forEach((dot, i) => dot.classList.toggle('out', i >= got));
    count.querySelector('.got').textContent = say.spill.got.replace('{got}', got).replace('{n}', spilt.n);
    if (fresh && !calm.matches) count.animate([{ opacity: 0, scale: .8 }, { opacity: 1, scale: 1 }], { duration: 220, easing: 'ease-out' });
  }

  function update(dt) {
    if (lit > 0 && (lit -= dt) <= 0) delete big.dataset.on;
    if (spilt) {
      spilt.time = Math.max(0, spilt.time - dt);
      count.querySelector('.left').textContent = say.spill.left.replace('{s}', Math.ceil(spilt.time));
      count.querySelector('.bar i').style.width = `${(100 * spilt.time / (spilt.span || 1)).toFixed(1)}%`;
      if (spilt.over) spilt.over += dt;
      else if (spilt.time <= 0) spilt.over = 1e-6;
      if (spilt.over > .5) { spilt = null; count.hidden = true; }
    }
    if (!slots.length) { read = 0; return; }
    if ((read -= dt) <= 0) { readPanels(); read = .25; }
    const { w, h, em } = picture();
    for (const slot of slots) {
      slot.age += dt;
      if (slot.gone) slot.gone += dt;
      dress(slot); // first: its words say how far it reaches
      place(slot, dt, w, h, em);
      slot.node.style.opacity = String(slot.gone ? clamp(1 - slot.gone / FADE, 0, 1) : clamp(slot.age / .2, 0, 1));
    }
    for (const slot of slots) if (slot.gone > FADE) slot.node.remove();
    slots = slots.filter(slot => slot.gone <= FADE);
  }

  return {
    set, hit, spill, update, resize,
    turn(x, z, yaw) { me = { x, z, yaw }; },
  };
}
