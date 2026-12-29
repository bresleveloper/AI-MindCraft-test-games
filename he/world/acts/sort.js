// SORT (architecture.md, section 5): papers come down a belt, one after the other, and you stamp YES or NO before each one
// falls off. ACTS' file. Left arrow or A is yes, right arrow or D is no, or one click on the button. With ARMS, Space holds
// the belt for a moment. One wrong too many and the belt stops. A card is { text, right: 'yes'|'no', wrong, set }: without
// `right` either answer will do, and `pay` lights come for every yes. `closed` crosses YES out, as an option on a card
// does: [{ if, cant | maynot }] (ctx.holds says whether an `if` holds).
// The desk on the screen is the set's: it is told here (the state `desk`, the moments `stamp` and `refused`), and its
// buttons say what the keys say.
import { SAY, clamp, fxOf, intents, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { yes: 'string', no: 'string', time: 'number', need: 'number', cards: 'list', pay: 'number', closed: 'list' };

// s. first: more for the first paper. faster: the last one has this much less time; never under `least`. ready: before the
// first; stamp: after each. holds: how often ARMS can hold the belt, hold: for so long. ahead: m from you to the belt
export const SORT = { time: 4, first: 1.2, faster: 0.35, least: 2.4, ready: 1.2, stamp: 0.45, holds: 3, hold: 2.5, ahead: 5.4 };
const FROZEN = 1e-4; // your top speed while you stand at the belt (walk.js: s.slow)
const MINT = '#8FF5E1', ORANGE = '#FF9A5C', GOLD = '#FFB84D';

export const limitOf = (step, i) => {
  const n = step.cards.length, share = step.need && n > 1 ? i / (n - 1) : 0;
  return Math.max(SORT.least, (step.time ?? SORT.time) * (1 - SORT.faster * share)) + (i ? 0 : SORT.first);
};
export const allowed = step => (step.need ? Math.max(0, step.cards.length - step.need) : Infinity);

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
  const fx = fxOf(ctx), cards = step.cards ?? [], n = cards.length, most = allowed(step), link = ctx.link;
  let me = walkerOf(ctx, null) ?? {};
  const arms = Boolean(me.parts?.arms), closed = (step.closed ?? []).find(c => ctx.holds?.(c.if));
  const holds = arms ? SORT.holds : 0;
  const belt = beltMeshes(ctx, frontOf(ctx, me)), home = { x: me.x, z: me.z, heading: me.heading };
  let i = -1, state = 'ready', time = SORT.ready, left = 0, wrong = 0, yesses = 0, streak = 0, spare = holds, held = 0, why = null;
  const set = [];

  // the desk as it stands, told in every frame (api/contract.js, `desk`). Before the first paper: the note, n 0.
  // why: what was said of this paper's YES where it is closed
  function tell() {
    link?.tell('desk', {
      paper: cards[i]?.text ?? step.next ?? '', n: i + 1, of: n, yes: step.yes ?? 'YES', no: step.no ?? 'NO', closed: Boolean(closed),
      holds, left: spare, wrong, most, streak, p: state === 'card' ? clamp(1 - left / limitOf(step, i), 0, 1) : -1, holding: held > 0, why,
    });
  }
  // of the keys and the buttons: a move to a side is its stamp, jump holds the belt; the dash does nothing here
  const input = intents(link, ['move', 'jump', 'press'], cap => {
    if (cap === 'left') choose(true);
    else if (cap === 'right') choose(false);
    else if (cap === 'jump') hold();
  });
  tell();

  function choose(yes) {
    if (state !== 'card') return false;
    if (yes && closed) {
      why = closed.maynot ?? closed.cant ?? '';
      link?.say('refused', { text: why });
      ctx.sound?.('chip', { step: 2 });
      return false;
    }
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
    link?.say('stamp', { said: yes ? 'yes' : 'no', right, fell }); // fell: nobody said anything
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
    why = null;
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
      if (state !== 'done') tell(); // a win or a miss takes the desk away (end)
      belt?.update(dt, state === 'card' ? p : -1);
    },
    on() {},
    end() {
      state = 'done';
      input.off();
      link?.tell('desk', null);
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
