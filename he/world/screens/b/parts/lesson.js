// THE FIRST MINUTES ON THE GLASS (docs/visual-comm/plan-b.md 5.8): what the state `lesson` says. The one gold panel with the
// step, the other one's bubble (or your echo's), the key it pressed beside it, and the slabs you are asked to step on. The
// title stands on the same slabs, so they are asked for here: glass.get('slabs').title(true) · .hit(id, learnt).
// Not drawn here: the caps of open, mind and map (B1: near.js, numbers, the map), the fold line (the strip), the line under
// the answers (B2). B3.
import { STRENGTH } from '../place.js';

// the slabs round you: [m ahead, m to your right] and [wide, deep], so that they stand on the glass as the drawings have
// them (B1, B2). step: the note of the game's tune (way.js, audio.js RINGTONE) that each arrow has
const SLABS = {
  up: { to: [7, 0], size: [3.8, 6], step: 13 }, // deep: it is the thing that stands first at the title (5.2)
  left: { to: [-.7, -4.2], size: [2.6, 2.7], step: 15 },
  right: { to: [-.7, 4.2], size: [2.6, 2.7], step: 14 },
  down: { to: [-4.5, 0], size: [2.7, 2.1], step: 13 }, // up, left, right, down: 13 15 14 13
  jump: { to: [-3.6, 0], size: [3.9, 2.4], step: 17 },
};
const WALK = ['up', 'left', 'right', 'down'];
const THEIRS = new Set(['answer', 'open', 'mind', 'map', 'fold']); // lessons that other parts show
const GONE = 12, BACK = 5;      // m: walked on, the arrows' slabs go · the Space slab comes under you again
const DONE = 1.4;               // s: a slab you have used stays mint, then goes
const KEYS = new Set(['jump', 'ping', 'dash', 'grab', 'call', 'left', 'look']); // what the other one presses beside itself
const DID = { jump: 'jump', ping: 'ping', dash: 'dash', grab: 'grab', call: 'call', left: 'move' };
const ECHO = .45;                 // s after your echo appears it makes its move (view/echo.js), and its key goes down

// where a slab lies for somebody who stands at `you` ({ x, z, yaw })
function slabAt(id, you) {
  const [a, b] = SLABS[id].to, s = Math.sin(you.yaw), c = Math.cos(you.yaw);
  return [you.x - s * a + c * b, you.z - c * a - s * b];
}
// the four arrows as the title has them round you, for check/titles.mjs to photograph: → [[mark, what is drawn]]
export const titleSlabs = you => WALK.map(id => [`slab:${id}`, { at: slabAt(id, you), yaw: you.yaw, size: SLABS[id].size, glyph: id, tone: id === 'up' ? 'now' : 'plain' }]);

export function create(glass) {
  const { kit, link, turns } = glass, el = kit.el;
  let lesson = null, card = null, film = null, title = null, curtain = null, dark = null;
  let titling = false;                    // the title stands on the slabs
  const slabs = new Map();                // id → { x, z, y, yaw, tone, down, sent, hit, release, left }
  let placedAt = null, jumpFor = null, asked = '';
  // a slab comes when nothing else moves (5.19)
  const turn = (name, run) => {
    if (asked === name) return;
    asked = name;
    const go = () => { if (asked === name) { asked = ''; run(); } };
    turns.ask({ name: 'slab', secs: .3, go, skip: go });
  };

  // ---- the slabs ----
  const word = () => kit.word('space');
  function tell(id) {
    const s = slabs.get(id);
    const spec = s && { at: [s.x, s.z], yaw: s.yaw, size: SLABS[id].size, glyph: id === 'jump' ? word() : id, tone: s.tone, down: s.down };
    const sent = JSON.stringify(spec ?? null);
    if (s) { if (s.sent === sent) return; s.sent = sent; }
    link.mark(`slab:${id}`, spec ?? null);
  }
  function place(id, you, tone) {
    const slab = slabs.get(id) ?? { hit: el('div', ''), down: false }, [x, z] = slabAt(id, you);
    Object.assign(slab, { x, z, y: you.y, yaw: you.yaw, tone, left: null });
    if (!slabs.has(id)) { // a press on it is a press of its key (the frame hears data-press)
      slab.hit.dataset.press = id;
      slab.hit.className = 'b-at b-off';
      glass.root.prepend(slab.hit); // under all else
      slabs.set(id, slab);
    }
    tell(id);
  }
  function remove(id) {
    const s = slabs.get(id);
    if (!s) return;
    s.hit.remove();
    slabs.delete(id);
    link.mark(`slab:${id}`, null);
  }
  const clear = () => [...slabs.keys()].forEach(remove);
  function hit(id, learnt = false, held = false, silent = false) {
    const s = slabs.get(id);
    if (!s) return;
    s.down = true;
    s.release = held ? Infinity : .08;
    if (learnt) s.tone = 'learnt';
    tell(id);
    if (!silent) link.sound('line', { step: SLABS[id].step });
  }
  // you stand on it: it sinks under you and stays down until you step off
  function stood(id, s, you) {
    const dx = you.x - s.x, dz = you.z - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw), [w, d] = SLABS[id].size;
    const on = !you.air && Math.abs(dx * c - dz * n) <= w / 2 && Math.abs(-dx * n - dz * c) <= d / 2;
    if (on === Boolean(s.under)) return;
    s.under = on;
    if (on) hit(id, true, true);
    else if (s.release === Infinity) s.release = .08;
  }
  // where a slab lies on the glass: the bench says, else its corners
  function box(id, s) {
    const known = link.where(`slab:${id}`);
    if (known) return known.out ? null : [known.x - known.r, known.y - known.r * .45, known.r * 2, known.r * .9];
    const [w, d] = SLABS[id].size, c = Math.cos(s.yaw), n = Math.sin(s.yaw), pts = [];
    for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = link.where([s.x + lx * w / 2 * c + lz * d / 2 * n, s.y + .18, s.z - lx * w / 2 * n + lz * d / 2 * c]);
      if (!p || p.ahead === false) return null;
      pts.push(p);
    }
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys);
    return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
  }

  const learnt = id => { if (slabs.has(id) && slabs.get(id).tone !== 'learnt') hit(id, true); }; // once: it has sounded already
  const round = you => {
    remove('jump');
    for (const id of WALK) place(id, you, id === 'up' ? 'now' : 'plain');
    placedAt = { x: you.x, z: you.z };
  };

  glass.offer('slabs', {
    title(on) {
      titling = on;
      if (!on) return;
      const you = link.you();
      if (you && !slabs.has('up')) round(you);
    },
    hit,
    has: id => slabs.has(id),
  });

  // ---- the gold panel, the bubble, the key beside it ----
  const panel = glass.root.appendChild(kit.goldPanel(''));
  panel.classList.add('b-at', 'b-off');
  const side = glass.root.appendChild(el('div', 'b-at b-off'));
  // a soft night round the white key: on the bright ground it did not stand off
  Object.assign(side.style, { borderRadius: 'calc(var(--b-u) * 14px)', boxShadow: '0 0 calc(var(--b-u) * 36px) calc(var(--b-u) * 14px) rgba(5,12,34,.55)' });
  let saidAt = null; // where what is said lies: the name field keeps clear of it
  glass.offer('said', () => (bubble ? saidAt : null));
  let bubble = null, said = '', drawn = '', size = [0, 0], cap = null, capName = '', capSize = [0, 0], shown = false, tapIn = 0;

  const off = () => title || curtain || card || film || glass.quiet || (dark?.why === 'drill' && dark.to > 0);
  const what = () => (lesson && !THEIRS.has(lesson.id) ? lesson : null);

  function draw(l) {
    const S = glass.sizes(), key = `${l.id}|${l.go}|${S.W}x${S.H}`;
    if (key === drawn) return;
    drawn = key;
    const calm = l.id === 'race'; // in the race the sign over ENTER is the one gold thing (5.2): this panel only says how
    kit.quiet(panel, calm);
    kit.sentence(panel, l.go, { size: 56, state: calm ? 'plain' : 'now', width: { jump: 160 } });
    if (l.id === 'look') { // a mouse, its left button lit, moving
      const mouse = kit.icon('mouse');
      Object.assign(mouse.style, { width: 'calc(var(--b-u) * 58px)', height: 'calc(var(--b-u) * 58px)', minWidth: '34px', minHeight: '34px' });
      if (!glass.calm) mouse.animate([{ translate: '-9px 0' }, { translate: '9px 0' }, { translate: '-9px 0' }], { duration: 1400, iterations: Infinity, easing: 'ease-in-out' });
      panel.prepend(mouse);
    }
    const [w] = kit.measure(panel);
    // the drawings' widths (B1, B2). The walk's line is the title's: the same width, so that nothing jumps
    size = [Math.min(Math.max(w + 1, Math.round((l.id === 'walk' ? 800 : 600) * S.u)), S.W - 2 * S.left), S.panel.h];
  }

  // the other one's words, or your echo's: by 'nobody' they are the strip's
  function speech(l) {
    const text = l && l.by !== 'nobody' && !off() ? l.say : '';
    if (!text) {
      bubble?.end();
      bubble = null;
      said = '';
      return;
    }
    const from = l.by === 'other' ? 'other' : link.where('echo') ? 'echo' : 'you';
    const sum = `${text}|${from}`;
    // ink as its tint: the kit's arrow to a speaker out of sight takes it, and would be white on white
    if (!bubble) {
      bubble = glass.bubble({ id: 'lesson', kind: 'other', tint: 'var(--b-ink)', from, talk: [{ kind: 'speech', text }] });
      bubble.box.style.padding = 'calc(var(--b-u) * 17px) calc(var(--b-u) * 26px)'; // a little fuller: it stood off the ground too little
      // and a night shade round it, as round the gold sign: a white bubble does not stand off a bright sky (check/b.mjs, "first")
      bubble.box.style.boxShadow = '0 0 calc(var(--b-u) * 40px) calc(var(--b-u) * 10px) rgba(4, 10, 30, .5)';
    } else if (sum !== said) bubble.set({ from, talk: [{ kind: 'speech', text }] });
    said = sum;
  }

  function key(l) {
    const name = l && !l.done && l.by !== 'nobody' && (l.id === 'leap' || l.by === 'echo') && KEYS.has(l.intent) ? l.intent : '';
    if (name === capName) return;
    capName = name;
    cap = name ? kit.cap(name, { state: 'other', size: 62 }) : null; // larger than a cap at rest: it is what you look at first
    side.replaceChildren(...(cap ? [cap] : []));
    capSize = cap ? kit.measure(side).map(v => v + 2) : [0, 0];
    tapIn = cap && l.by === 'echo' ? ECHO : 0;
  }

  const pressedBy = () => (lesson?.by === 'echo' ? (link.where('echo') ? 'echo' : 'you') : 'other');
  // the drawing has the cap beside the one that pressed it, on its far side from you
  function beside() {
    const ref = pressedBy(), p = link.where(ref), you = ref === 'you' ? null : link.where('you');
    if (!p || p.out || p.ahead === false) return null;
    const S = glass.sizes(), [w, h] = capSize, gap = (p.r ?? 0) + Math.round(40 * S.u);
    const x = !you || p.x >= you.x - 1 ? p.x + gap : p.x - gap - w;
    return [Math.round(Math.max(S.left, Math.min(S.W - S.left - w, x))), Math.round(Math.max(S.top, Math.min(S.foot - h, p.y - h / 2))), w, h];
  }
  const meet = (a, b) => Boolean(a && b) && a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

  // ---- what the game says ----
  link.on('lesson', l => {
    const was = lesson;
    lesson = l;
    if (l?.shown && !shown && was?.id === l.id && !glass.calm) { // shown again: it asks again
      panel.animate([{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], { duration: 450, easing: 'ease-out' });
      if (cap && l.by === 'echo') tapIn = ECHO;
      else if (cap) kit.press(cap);
    }
    shown = Boolean(l?.shown);
    if (l?.id === 'walk' && l.done) learnt('up');
    if (l?.id === 'leap' && l.done && slabs.has('jump')) { learnt('jump'); slabs.get('jump').left ??= DONE; }
  });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('title', m => {
    if (!m && title?.again) clear(); // you go on from where you stopped: no first step there
    title = m;
    if (!m) titling = false;
  });
  link.on('did', ({ who, what: did }) => {
    if (who !== 'you' && cap && DID[capName] === did) kit.press(cap);
  });
  // your own presses, while the slabs lie there: down it goes. Nothing is taken: the key walks and leaps as ever
  glass.keys.on(5, (name, down) => {
    if (!slabs.has(name)) return false;
    const s = slabs.get(name);
    if (down) { if (s.release !== Infinity) hit(name, !titling, true); } else if (s.release === Infinity) s.release = .08;
    return false;
  });

  function frame(t, dt) {
    const l = what(), you = link.you();
    // the arrows round you in the first step; Space under you at the leap
    if (!title && you) {
      if (l?.id === 'walk' && !l.done && !slabs.has('up')) turn('walk', () => { const at = link.you(); if (at && what()?.id === 'walk') round(at); });
      if (l?.id === 'leap' && !l.done) {
        for (const id of WALK) remove(id);
        const s = slabs.get('jump');
        const lost = s && you.speed < .5 && Math.hypot(you.x - s.x, you.z - s.z) > BACK; // you left it: it comes under you again
        if (!s || jumpFor !== 'leap' || lost) turn('jump', () => { const at = link.you(); if (at && what()?.id === 'leap') { place('jump', at, 'now'); jumpFor = 'leap'; } });
      } else if (slabs.has('jump') && slabs.get('jump').left === null) remove('jump');
      if (slabs.has('up') && placedAt && Math.hypot(you.x - placedAt.x, you.z - placedAt.z) > GONE) for (const id of WALK) remove(id);
    }
    if (curtain) clear();
    const hide = !title && (card || film || glass.quiet);
    for (const [id, s] of slabs) {
      if (you && !title) stood(id, s, you);
      if (s.release !== undefined && s.release !== Infinity && (s.release -= dt) <= 0) { s.down = false; s.release = undefined; tell(id); }
      if (s.left !== null && (s.left -= dt) <= 0) { remove(id); continue; }
      const b = hide || glass.hidden ? null : box(id, s);
      kit.at(s.hit, b);
    }
    speech(l);
    key(off() ? null : l);
    if (tapIn > 0 && (tapIn -= dt) <= 0 && cap) kit.press(cap);
  }

  return {
    wants() {
      const l = what(), wants = [];
      if (l?.go && !off()) {
        draw(l);
        wants.push({ id: 'lesson:panel', side: 'bottom', y: glass.sizes().panel.y, w: size[0], h: size[1], strength: STRENGTH.panel });
      }
      // 1 px more than measured: the measure is rounded, and half a px short it breaks into one line more than it says
      if (bubble) { const want = bubble.want(); wants.push({ ...want, w: want.w + 1 }); }
      if (cap) wants.push({ id: 'lesson:key', side: 'world', how: 'over', ref: pressedBy(), w: capSize[0], h: capSize[1], strength: STRENGTH.door });
      return wants;
    },
    put(boxes) {
      kit.at(panel, boxes['lesson:panel'] ?? null);
      const at = cap ? beside() : null;
      kit.at(side, at && !meet(at, boxes.lesson) && !meet(at, boxes['lesson:panel']) ? at : boxes['lesson:key'] ?? null);
      saidAt = boxes.lesson ?? null;
      bubble?.put(saidAt);
    },
    frame,
    probe: () => ({}),
    size() { drawn = ''; capName = ''; },
    end() {
      clear();
      bubble?.end();
      panel.remove();
      side.remove();
    },
  };
}
