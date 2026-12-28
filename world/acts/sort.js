// SORT (architecture.md, section 5): papers come down a belt, one after the other, and you stamp YES or NO before each one
// falls off. ACTS' file. Left arrow or A is yes, right arrow or D is no, or one click on the button. With ARMS, Space holds
// the belt for a moment. One wrong too many and the belt stops. A card is { text, right: 'yes'|'no', wrong, set }: without
// `right` either answer will do, and `pay` lights come for every yes. `closed` crosses YES out, as an option on a card
// does: [{ if, cant | maynot }] (ctx.holds says whether an `if` holds).
import { SAY, clamp, el, fill, fxOf, keys, looks, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { yes: 'string', no: 'string', time: 'number', need: 'number', cards: 'list', pay: 'number', closed: 'list' };

// s. first: more for the first paper. faster: the last one has this much less time; never under `least`. ready: before the
// first; stamp: after each. holds: how often ARMS can hold the belt, hold: for so long. ahead: m from you to the belt
export const SORT = { time: 4, first: 1.2, faster: 0.35, least: 2.4, ready: 1.2, stamp: 0.45, holds: 3, hold: 2.5, ahead: 5.4 };
const FROZEN = 1e-4; // your top speed while you stand at the belt (walk.js: s.slow)
const YES_KEYS = ['ArrowLeft', 'KeyA'], NO_KEYS = ['ArrowRight', 'KeyD'];
const CODES = [...YES_KEYS, ...NO_KEYS, 'Space', 'ArrowUp', 'KeyW', 'ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight', 'KeyX'];
const MINT = '#8FF5E1', ORANGE = '#FF9A5C', GOLD = '#FFB84D';

export const limitOf = (step, i) => {
  const n = step.cards.length, share = step.need && n > 1 ? i / (n - 1) : 0;
  return Math.max(SORT.least, (step.time ?? SORT.time) * (1 - SORT.faster * share)) + (i ? 0 : SORT.first);
};
export const allowed = step => (step.need ? Math.max(0, step.cards.length - step.need) : Infinity);

// ---- the belt on the screen: on the right, where cards stand; low enough to leave the round map and its button free ----
const CSS = `
.sortdesk { position: absolute; z-index: 3; right: 1.4em; bottom: 3.4em; box-sizing: border-box; width: 21em; max-width: 94vw;
  display: grid; gap: .6em; padding: .8em .9em .9em; border-radius: 1.3em; background: rgba(5, 12, 34, .86); pointer-events: auto;
  box-shadow: 0 0 0 1px rgba(150, 185, 255, .24), 0 1.2em 3em rgba(0, 0, 0, .35); text-align: center; user-select: none; }
.sortdesk header { display: flex; justify-content: space-between; align-items: center; gap: .6em; font-size: var(--label, .8em); letter-spacing: .14em; color: var(--dim, #BFD0EA); }
.sortdesk .sd-lamps { display: flex; gap: .4em; }
.sortdesk .sd-lamps i { width: .8em; height: .8em; border-radius: 50%; background: ${GOLD}; box-shadow: 0 0 .6em ${GOLD}; }
.sortdesk .sd-lamps i.sd-out { background: none; box-shadow: inset 0 0 0 .14em #6C7FA8; }
.sortdesk .sd-row { min-width: 6.5em; text-align: right; color: ${GOLD}; font-weight: 600; }
.sortdesk .sd-belt { position: relative; height: 12.5em; overflow: hidden; border-radius: .9em; background: repeating-linear-gradient(180deg, #111f45 0 1.15em, #182a58 1.15em 1.35em); }
.sortdesk .sd-belt::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 2.4em; background: linear-gradient(180deg, rgba(255, 154, 92, 0), rgba(255, 154, 92, .55)); opacity: var(--near, 0); }
.sortdesk .sd-paper { position: absolute; z-index: 1; left: 7%; right: 7%; top: 0; min-height: 6em; display: grid; place-items: center; box-sizing: border-box; padding: .7em .8em;
  border-radius: .4em; background: #F4EBDD; color: #14203F; font-size: var(--big, 1.2em); font-weight: 600; line-height: 1.24; box-shadow: 0 .45em 1.1em rgba(0, 0, 0, .5); }
.sortdesk .sd-paper.sd-note { background: #1B2A55; color: #EAF4FF; font-weight: 500; }
.sortdesk .sd-paper b { position: absolute; right: .35em; bottom: .15em; rotate: -12deg; padding: 0 .35em; border: .17em solid; border-radius: .3em; font-size: 1.15em; letter-spacing: .08em; text-transform: uppercase; }
.sortdesk .sd-paper.sd-yes b { color: #0E8F6A; } .sortdesk .sd-paper.sd-no b { color: #C9500F; }
.sortdesk .sd-paper.sd-wrong { background: #FFD3B0; } .sortdesk .sd-paper.sd-fell { opacity: .5; }
.sortdesk .sd-buttons { display: grid; grid-template-columns: 1fr 1fr; gap: .7em; }
.sortdesk button { display: flex; align-items: center; justify-content: center; gap: .5em; margin: 0; padding: .5em .4em; border: .13em solid; border-radius: .9em; font: inherit; font-weight: 700; font-size: var(--big, 1.2em); cursor: pointer; pointer-events: auto; }
.sortdesk button.sd-yes { color: ${MINT}; border-color: ${MINT}; background: rgba(143, 245, 225, .1); }
.sortdesk button.sd-no { color: ${ORANGE}; border-color: ${ORANGE}; background: rgba(255, 154, 92, .1); }
.sortdesk button:hover { filter: brightness(1.25); }
.sortdesk button.sd-hit { transform: scale(.94); background: rgba(234, 244, 255, .28); }
.sortdesk button.sd-crossed { opacity: .4; text-decoration: line-through; cursor: not-allowed; }
.sortdesk .sd-why { font-size: var(--small, .86em); color: var(--dim, #BFD0EA); min-height: 1.2em; }
.sortdesk .sd-hold { font-size: var(--small, .86em); font-weight: 600; letter-spacing: .08em; color: #EAF4FF; border-color: rgba(150, 185, 255, .4); background: none; }
.sortdesk .sd-hold i { width: .55em; height: .55em; border-radius: 50%; background: ${MINT}; }
.sortdesk .sd-hold i.sd-out { background: none; box-shadow: inset 0 0 0 .1em #6C7FA8; }
.sortdesk.sd-held .sd-belt { box-shadow: inset 0 0 0 .18em ${MINT}; }
`;

function deskUI(step, { closed, holds, choose, hold }) {
  if (typeof document === 'undefined') return null;
  looks('sort-desk', CSS);
  const yesWord = step.yes ?? 'YES', noWord = step.no ?? 'NO';
  const count = el('span', 'sd-count'), lamps = el('span', 'sd-lamps'), row = el('span', 'sd-row');
  const paper = el('div', 'sd-paper sd-note'), belt = el('div', 'sd-belt', paper);
  const button = (cls, ...inside) => Object.assign(el('button', cls, ...inside), { type: 'button' });
  const yes = button(closed ? 'sd-yes sd-crossed' : 'sd-yes', el('kbd', '', '←'), el('span', '', yesWord)), no = button('sd-no', el('span', '', noWord), el('kbd', '', '→'));
  const why = el('p', 'sd-why');
  const pips = holds ? Array.from({ length: holds }, () => el('i')) : [];
  const holder = holds ? button('sd-hold', el('kbd', '', SAY.space), el('span', '', SAY.holdBelt), pips) : null;
  const box = el('div', 'sortdesk', el('header', '', count, lamps, row), belt, el('div', 'sd-buttons', yes, no), holder, why);
  box.setAttribute('role', 'group');
  for (const [b, act] of [[yes, () => choose(true)], [no, () => choose(false)], [holder, hold]]) {
    if (!b) continue;
    b.addEventListener('mousedown', e => e.preventDefault()); // no button takes the focus
    b.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); act(); } });
  }
  (document.getElementById('game') ?? document.body).append(box);
  const flash = b => { b.classList.add('sd-hit'); setTimeout(() => b.classList.remove('sd-hit'), 120); };
  let travel = 0;
  const ui = {
    intro(text) {
      paper.textContent = text;
      paper.className = 'sd-paper sd-note';
      paper.style.transform = 'translateY(2.2em)';
    },
    card(card, i, n) {
      count.textContent = fill(SAY.card, { n: i + 1, of: n });
      why.textContent = '';
      paper.getAnimations?.().forEach(a => a.cancel()); // the last one flew off and stays there until this
      paper.textContent = card.text;
      paper.className = 'sd-paper';
      travel = Math.max(0, belt.clientHeight - paper.offsetHeight - 4);
      paper.style.transform = 'translateY(0)';
      paper.animate?.([{ opacity: 0, translate: '0 -1.4em' }, { opacity: 1, translate: '0 0' }], { duration: 160, easing: 'ease-out' });
    },
    // p: how far down the belt the paper is, 0 to 1; under 0 it is not on the belt
    draw(p, holding, t) {
      box.classList.toggle('sd-held', holding);
      belt.style.backgroundPositionY = `${(t * 38) % 1000}px`;
      belt.style.setProperty('--near', String(clamp((p - 0.6) / 0.4, 0, 1)));
      if (p >= 0) paper.style.transform = `translateY(${p * travel}px)`;
    },
    stamp(said, right, fell) {
      if (fell) paper.classList.add('sd-fell');
      else {
        flash(said ? yes : no);
        paper.classList.add(said ? 'sd-yes' : 'sd-no');
        paper.append(el('b', '', said ? yesWord : noWord));
      }
      if (!right) paper.classList.add('sd-wrong');
      const x = fell ? 0 : said ? -120 : 120;
      paper.animate?.([
        { transform: paper.style.transform, offset: 0 },
        { transform: `${paper.style.transform} scale(1.06)`, offset: right ? 0.18 : 0.12 },
        ...(right ? [] : [{ transform: `${paper.style.transform} translateX(-.6em)`, offset: 0.3 }, { transform: `${paper.style.transform} translateX(.6em)`, offset: 0.45 }]),
        { transform: fell ? `translateY(${travel + 220}px) rotate(8deg)` : `${paper.style.transform} translateX(${x}%) rotate(${x / 9}deg)`, opacity: 0, offset: 1 },
      ], { duration: SORT.stamp * 1000 + 60, easing: 'ease-in', fill: 'forwards' });
    },
    score(wrong, most, streak, left) {
      lamps.replaceChildren(...(most === Infinity ? [] : Array.from({ length: most }, (_, k) => el('i', k < most - wrong ? '' : 'sd-out'))));
      row.textContent = streak >= 3 ? fill(SAY.row, { n: streak }) : '';
      if (streak >= 3) row.animate?.([{ scale: 1.5 }, { scale: 1 }], 220);
      pips.forEach((pip, k) => pip.classList.toggle('sd-out', k >= left));
    },
    refuse(text) {
      why.textContent = text;
      yes.animate?.([{ translate: '0' }, { translate: '-.5em' }, { translate: '.5em' }, { translate: '0' }], 260);
    },
    remove() { box.remove(); },
  };
  return ui;
}

// ---- the belt in the world: across your way, the yes stamp at its left end and the no stamp at its right ----
function beltMeshes(ctx, at) {
  if (!ctx.kit?.build) return null;
  const made = [], keep = mesh => (made.push(mesh), mesh);
  const b = ctx.kit.build();
  b.paint('#101A38', '#6C7FA8').box(0, 1.08, 0, 7, 0.18, 1.6);
  for (const x of [-3, 0, 3]) b.paint('#0B1228', '#46507A').box(x, 0.5, 0, 0.26, 1, 1.3);
  b.paint('#1B2A55', '#8FF5E1', { glow: 0.3 }).box(0, 1.19, 0.82, 7, 0.07, 0.07).box(0, 1.19, -0.82, 7, 0.07, 0.07);
  const table = keep(b.done('belt', { cast: false }));
  const sheet = () => {
    const p = ctx.kit.build();
    p.paint('#F4EBDD', '#FFFFFF', { glow: 0.55 }).box(0, 0, 0, 1.15, 0.06, 0.9);
    p.paint('#14203F', '#6C7FA8', { glow: 0.1 }).box(0, 0.04, -0.15, 0.74, 0.02, 0.11).box(-0.09, 0.04, 0.13, 0.56, 0.02, 0.09);
    return keep(p.done('belt paper', { cast: false }));
  };
  const stampOf = (colour, rim) => {
    const s = ctx.kit.build();
    s.paint(colour, rim, { glow: 0.6 }).box(0, 0.16, 0, 1.05, 0.32, 0.9);
    s.paint('#141C36', '#6C7FA8').tube([[0, 0.3, 0], [0, 0.9, 0]], [0.15, 0.15], 8).paint(colour, rim, { glow: 0.6 }).box(0, 1.08, 0, 0.52, 0.38, 0.52);
    return keep(s.done('stamp', { cast: false }));
  };
  const paper = sheet(), next = sheet(), stamps = { yes: stampOf('#1C7A66', MINT), no: stampOf('#9A4310', ORANGE) };
  const [rx, rz] = [Math.cos(at.yaw), -Math.sin(at.yaw)]; // your right
  const put = (mesh, u, y) => mesh.position.set(at.x + rx * u, at.y + y, at.z + rz * u);
  table.position.set(at.x, at.y, at.z);
  table.rotation.y = paper.rotation.y = next.rotation.y = stamps.yes.rotation.y = stamps.no.rotation.y = at.yaw;
  put(stamps.yes, -3, 2.5);
  put(stamps.no, 3, 2.5);
  let u = 2.9, fly = null, flying = 0;
  return {
    at: () => [at.x + rx * u, at.y + 1.45, at.z + rz * u],
    stamp(yes, fell) { fly = { yes, fell }; flying = 0; },
    update(dt, p) {
      if (fly) {
        flying += dt;
        const k = Math.min(1, flying / 0.4);
        if (!fly.fell) { // the stamp comes down on the paper and goes back, the paper flies to its side
          const stamp = fly.yes ? stamps.yes : stamps.no, down = k < 0.35 ? k / 0.35 : Math.max(0, 1 - (k - 0.35) / 0.65);
          put(stamp, (fly.yes ? -3 : 3) * (1 - down) + u * down, 2.5 - 1.22 * down);
          const out = Math.max(0, (k - 0.35) / 0.65);
          put(paper, u + (fly.yes ? -3.5 : 3.5) * out, 1.22 + 3 * out * (1 - out * 0.4));
        } else put(paper, u - 0.8 * k, 1.22 - 1.2 * k * k);
        paper.setEnabled(k < 1);
        if (k >= 1) fly = null;
      } else {
        u = 2.9 - 5.8 * clamp(p, 0, 1);
        paper.setEnabled(p >= 0);
        put(paper, u, 1.22);
      }
      put(next, 3.05, 1.22);
    },
    dispose() { for (const mesh of made) mesh.dispose(); },
  };
}

// where the belt stands: ahead of you as the camera looks, and you turn to it
function frontOf(ctx, me) {
  const eye = ctx.stage?.camera?.position;
  let fx = eye ? me.x - eye.x : -Math.sin(me.heading ?? 0), fz = eye ? me.z - eye.z : -Math.cos(me.heading ?? 0);
  const long = Math.hypot(fx, fz) || 1;
  fx /= long; fz /= long;
  me.heading = Math.atan2(-fx, -fz);
  const x = me.x + fx * SORT.ahead, z = me.z + fz * SORT.ahead;
  return { x, z, y: heightAt(x, z), yaw: me.heading };
}

export function create(step, ctx) {
  const fx = fxOf(ctx), cards = step.cards ?? [], n = cards.length, most = allowed(step);
  let me = walkerOf(ctx, null) ?? {};
  const arms = Boolean(me.parts?.arms), closed = (step.closed ?? []).find(c => ctx.holds?.(c.if));
  const belt = beltMeshes(ctx, frontOf(ctx, me)), home = { x: me.x, z: me.z, heading: me.heading };
  let i = -1, state = 'ready', time = SORT.ready, left = 0, wrong = 0, yesses = 0, streak = 0, spare = arms ? SORT.holds : 0, held = 0, clock = 0;
  const set = [];

  const ui = deskUI(step, { closed, holds: spare, choose: yes => choose(yes), hold: () => hold() });
  ui?.intro(step.next ?? '');
  ui?.score(0, most, 0, spare);
  const input = keys(CODES, code => {
    if (YES_KEYS.includes(code)) choose(true);
    else if (NO_KEYS.includes(code)) choose(false);
    else if (code === 'Space') hold();
  });

  function choose(yes) {
    if (state !== 'card') return false;
    if (yes && closed) { ui?.refuse(closed.maynot ?? closed.cant ?? ''); ctx.sound?.('chip', { step: 2 }); return false; }
    const card = cards[i];
    if (yes) yesses++;
    judged(yes, card.right ? (card.right === 'yes') === yes : true, false);
    return true;
  }
  function hold() {
    if (state !== 'card' || !spare || held > 0) return false;
    spare--;
    held = SORT.hold;
    ctx.sound?.('chip', { step: 5 });
    ui?.score(wrong, most, streak, spare);
    return true;
  }
  function judged(yes, right, fell) {
    const card = cards[i];
    state = 'stamp';
    time = SORT.stamp;
    held = 0;
    if (!right) { wrong++; streak = 0; } else if (!fell) streak++;
    if (card.set && (card.right ? !right : yes === true)) set.push(...[card.set].flat());
    if (!right && (card.wrong || fell)) ctx.line?.(card.wrong ?? SAY.fell);
    ui?.stamp(yes, right, fell);
    ui?.score(wrong, most, streak, spare);
    belt?.stamp(yes, fell);
    if (!fell) ctx.sound?.('stamp', { step: yes ? 1 : 0 }); // the thump of the stamp, and the chime or the thud after it
    ctx.sound?.(right ? 'spark' : 'shove', right ? { step: Math.min(12, streak + 1) } : undefined);
    const at = belt?.at() ?? [me.x, me.y + 1.4, me.z];
    if (!fell) fx.burst({ at, n: right ? 10 + Math.min(20, streak * 3) : 14, colour: yes ? MINT : ORANGE, speed: 2.6, up: 3, length: 0.7 });
    if (!right) fx.screen({ shake: 0.06, length: 0.2 });
    else if (streak && streak % 5 === 0) fx.ring({ at: [me.x, me.y, me.z], size: 6, colour: GOLD, length: 0.6 });
  }
  function deal() {
    if (wrong > most) return finish(false);
    if (++i >= n) return finish(true);
    state = 'card';
    left = limitOf(step, i);
    ui?.card(cards[i], i, n);
  }
  function finish(won) {
    state = 'done';
    if (!won) return ctx.miss('belt');
    fx.burst({ at: [me.x, me.y + 1.6, me.z], n: 60, colour: GOLD, speed: 4, up: 4, length: 1.1 });
    ctx.sound?.('chord');
    return ctx.win({ light: (step.pay ?? 0) * yesses, seen: false, set, right: n - wrong, of: n });
  }

  return {
    target: { x: me.x, z: me.z },
    home: () => home,
    choose,
    hold,
    get state() { return state; },
    get card() { return state === 'card' ? { ...cards[i], i, left, limit: limitOf(step, i) } : null; },
    get wrong() { return wrong; },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      me.slow = FROZEN;
      input.tick();
      clock += held > 0 ? 0 : dt;
      let p = -1;
      if (state === 'ready') {
        time -= dt;
        if (time <= 0) deal();
      } else if (state === 'card') {
        if (held > 0) held -= dt;
        else left -= dt;
        p = clamp(1 - left / limitOf(step, i), 0, 1);
        if (left <= 0) judged(null, !cards[i].right, true);
      } else if (state === 'stamp') {
        time -= dt;
        if (time <= 0) deal();
      }
      ui?.draw(state === 'card' ? p : -1, held > 0, clock);
      belt?.update(dt, state === 'card' ? p : -1);
    },
    on() {},
    end() {
      state = 'done';
      input.off();
      ui?.remove();
      belt?.dispose();
      me.slow = 0;
    },
  };
}

// how the bots play it: with nothing that must be right it is always won, and the light is for the yeses said
export function simulate(step, skill, rnd) {
  const n = step.cards?.length ?? 0, seconds = SORT.ready + n * (1.4 + 0.8 * rnd());
  if (!step.need) return { won: true, seconds, light: Math.round((step.pay ?? 0) * n * (0.4 + 0.6 * rnd())), seen: false };
  return { won: rnd() < clamp(skill * 0.9, 0.05, 0.97), seconds, light: 0, seen: false };
}
