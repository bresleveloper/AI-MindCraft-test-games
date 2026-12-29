// BEFORE THE WORLD, AND THE TITLE (docs/visual-comm/plan-b.md 5.7; picture B1). The game's name and lead at your side of
// the top, the one gold panel with ↑ in it, the other doors in the corner, and the slabs round you (lesson.js lays them).
// While the island loads, a still picture of the same place lies under it all and the cap fills with gold from below.
// ↑ pressed while it loads stays down, and you set off when the island is ready; the press that sets you off is also your
// first step. Every arrow answers: its slab is down while you hold the key, and plays its note; only ↑ sets you off.
// up up down down left right left right on the slabs plays the game's tune (6.2). Packet B3.
import { STRENGTH } from '../place.js';

const WAIT = .35, NEXT = .9;  // s: after ↑ before you set off, for a second ↑ (the code) · between the keys of the code
const STEP = .55;             // s your first step lasts; a key still held has repeated by then, and the shared keys walk on
const CODE = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right'];
const TUNE = [13, 15, 14, 13, 11, 12, 13, 10]; // the game's tune (way.js NOTES, audio.js RINGTONE)
const ARROWS = new Set(['up', 'down', 'left', 'right']);
const lower = t => (t && t === t.toUpperCase() && /[A-Z]/.test(t) ? t[0] + t.slice(1).toLowerCase() : t); // THE CLIMB → The climb
const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const words = () => glass.words('start');
  const style = (node, css) => (Object.assign(node.style, css), node);
  const slabs = () => glass.get('slabs');

  const still = style(el('div'), { position: 'absolute', inset: '0', background: 'center / cover no-repeat', opacity: '0', visibility: 'hidden' });
  glass.root.prepend(still);
  const veil = el('div', 'b-veil');
  const head = style(el('div'), { position: 'absolute', display: 'none', flexDirection: 'column', alignItems: 'flex-start', gap: 'calc(var(--b-u) * 2px)' });
  const panel = kit.goldPanel(''), corner = el('div', 'b-esc'), note = kit.panel(), hover = kit.panel(), sheet = kit.panel('sheet');
  for (const node of [panel, corner, note, hover, sheet]) node.classList.add('b-at', 'b-off');
  style(corner, { height: 'auto' });
  veil.hidden = true;
  glass.root.append(veil, head, panel, corner, note, hover, sheet);

  let model = null, built = '', sizes = { panel: null, corner: null, note: null, sheet: null };
  let gauge = null, upCap = null, sent = false, wanted = null, pend = null, code = null, step = null;
  let open = false, unesc = null, old = null, oldFor = 0, trouble = { warning: false, failed: false }, fades = 0;
  const timers = [];
  const later = (s, fn) => timers.push(setTimeout(fn, s * 1000));

  // ---- setting off ----
  const door = key => model.doors.find(d => d.key === key);
  const onward = () => (model.again ? { door: model.again.door, resume: true } : { door: (door('1') ?? model.doors[0])?.id ?? 'day', resume: false, first: true });
  const stopped = () => !model || sent || trouble.warning || trouble.failed;
  function go({ door: id, resume, first }) {
    if (stopped()) return;
    pend = code = null;
    if (!model.ready) { wanted = { door: id, resume, first }; if (upCap) style(upCap, { translate: '0 calc(var(--b-u) * 4px)' }); return; }
    wanted = null;
    close();
    // set before it is sent: the game takes the title away while it takes this, and your first step goes with that
    sent = true;
    step = first ? { left: null } : null;
    if (link.send('start', { door: id, resume }) === false) {
      sent = false;
      step = null;
      if (upCap) kit.shake(upCap);
    }
  }

  // ---- the old player's code ----
  function codeKey(name) { // → true: the press belongs to the code
    if (!code) {
      if (name !== 'up' || !pend) return false;
      pend = null;
      code = { at: 2, left: NEXT };
      return true;
    }
    if (name === CODE[code.at]) {
      code.at++;
      code.left = NEXT;
      if (code.at === CODE.length) tune();
      return true;
    }
    const off = code.at === 2 && name !== 'up'; // ↑ ↑ and then another arrow: you meant to set off, and are steering
    code = null;
    if (off) go(onward());
    return off;
  }
  function tune() {
    code = null;
    TUNE.forEach((note_, i) => later(.5 + i * .2, () => {
      link.sound('line', { step: note_ });
      slabs()?.hit([...ARROWS][i % 4], false, false, true); // they dance with it, silent
    }));
    old?.end();
    old = glass.bubble({ id: 'old', kind: 'other', from: 'you', talk: [{ kind: 'speech', text: words().howOld }] });
    oldFor = 4.5;
  }

  // ---- the sheet of the endings ----
  function close() {
    if (!open) return;
    open = false;
    unesc?.();
    glass.sheet('endings', false);
  }
  function openSheet() {
    if (open) return close();
    open = true;
    hover.classList.add('b-off');
    glass.sheet('endings', true);
    unesc = glass.esc(kit.word('close'), close);
  }

  function drawSheet() {
    const S = glass.sizes(), endings = model.endings ?? [], w = words();
    const heading = el('div', 'b-M b-c', model.heading ?? fill(w.endings, { n: endings.filter(e => e.seen).length, of: endings.length }));
    const cards = endings.map(e => {
      const picture = style(el('img'), { width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 'calc(var(--b-u) * 8px)', filter: e.seen ? '' : 'brightness(.16) saturate(.3)' });
      picture.alt = '';
      picture.src = link.still(e.id);
      const text = el('div', e.seen ? 'b-S' : 'b-S b-dim', e.seen ? lower(e.title) : e.riddle);
      return style(el('div', 'b-c', picture, text), { flex: '1 1 0', minWidth: '0', display: 'flex', flexDirection: 'column', gap: 'calc(var(--b-u) * 8px)' });
    });
    const row = style(el('div', '', ...cards), { display: 'flex', gap: 'calc(var(--b-u) * 18px)', alignItems: 'flex-start' });
    const shut = kit.button(kit.word('close'), { cap: 'leave', go: 'close' }); // data-go: its click is not Esc too
    shut.addEventListener('click', close);
    sheet.replaceChildren(heading, row, style(el('div', 'b-c', shut), {}));
    style(sheet, { display: 'flex', flexDirection: 'column', gap: 'calc(var(--b-u) * 20px)', padding: 'calc(var(--b-u) * 28px)' });
    const width = Math.min(S.sheet.w, S.W - 2 * S.left);
    style(sheet, { width: `${width}px`, height: '' });
    sizes.sheet = [width, sheet.offsetHeight];
  }

  // ---- a door you point at ----
  function point(button, d) {
    if (open) return;
    const sign = kit.svg('svg', { viewBox: '0 0 16 22', width: '1em', height: '1.4em' },
      kit.svg('path', { d: 'M2 21V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v18', fill: d.played ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2 }),
      kit.svg('path', { d: 'M0 21h16', stroke: 'currentColor', 'stroke-width': 2 }));
    const foot = style(el('div', 'b-S', sign, el('span', '', d.time ?? '')), { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)' });
    hover.replaceChildren(el('div', 'b-S b-dim', d.tag ?? ''), el('div', 'b-S', d.what ?? ''), foot);
    const S = glass.sizes(), width = Math.round(380 * S.u);
    style(hover, { width: `${Math.max(width, 240)}px`, height: '', padding: 'calc(var(--b-u) * 12px) calc(var(--b-u) * 18px)' });
    const at = button.getBoundingClientRect(), w = Math.max(width, 240), h = hover.offsetHeight, gold = panel.getBoundingClientRect();
    const x = Math.max(S.left, Math.min(S.W - S.left - w, at.x + at.width / 2 - w / 2));
    let y = at.y - h - S.gap;
    if (x < gold.right && x + w > gold.left && y < gold.bottom && y + h > gold.top) y = gold.top - h - S.gap; // never on the gold panel
    style(hover, { left: `${x}px`, top: `${y}px` });
    hover.classList.remove('b-off');
  }
  const unpoint = () => hover.classList.add('b-off');

  // ---- what stands on the glass ----
  function build() {
    const S = glass.sizes(), w = words(), m = model;
    const key = JSON.stringify([m.doors, m.again, m.endings, m.heading, m.notes, Boolean(m.ready), S.W, S.H]);
    if (key === built) return;
    built = key;
    // the name and lead, at your side of the top; at the very edge on the big island, for the giant, and with a saved
    // game: its lines reach down to where things stand a little in from the edge (Moti's screen, in Hebrew)
    const far = Boolean(m.again) || m.still === 'isle';
    style(head, { top: `${Math.round(36 * S.u)}px`, maxWidth: `${Math.round(640 * S.u)}px`, textShadow: '' });
    head.style.insetInlineStart = `${far ? S.left : Math.max(S.left, Math.round(S.W / 2 - 660 * S.u))}px`;
    const lines = [el('div', 'b-XL b-shade', w.name), el('div', 'b-M b-shade', w.lead1, el('br'), w.lead2)];
    if (m.again) {
      const what = [lower(m.again.title), m.again.when, m.again.name].filter(Boolean).join(' · ');
      lines.push(style(el('div', 'b-S b-shade', el('b', '', what), ...(m.again.tell ?? []).slice(0, 3).map(t => el('div', 'b-dim', t))), { marginTop: 'calc(var(--b-u) * 12px)' }));
    }
    head.replaceChildren(...lines);
    // the one gold panel
    kit.sentence(panel, m.again ? w.goOn : w.press, { size: 56, state: m.ready ? 'now' : 'plain' });
    upCap = panel.querySelector('[data-cap="up"]');
    gauge = null;
    if (!m.ready && upCap) {
      style(upCap, { position: 'relative', isolation: 'isolate' });
      for (const child of upCap.children) style(child, { position: 'relative', zIndex: '1' });
      gauge = style(el('i'), { position: 'absolute', left: '-2px', right: '-2px', bottom: '-2px', borderRadius: 'inherit', background: 'linear-gradient(180deg, var(--b-gold-hi), var(--b-gold-lo))' });
      upCap.prepend(gauge);
      if (wanted) style(upCap, { translate: '0 calc(var(--b-u) * 4px)' });
    }
    style(panel, { width: '', height: '' });
    sizes.panel = [Math.min(Math.max(kit.measure(panel)[0] + 1, Math.round(800 * S.u)), S.W - 2 * S.left), S.panel.h];
    // the other doors
    const others = m.doors.filter(d => m.again || d.key !== '1');
    const buttons = others.map(d => {
      const b = kit.door(d.id, lower(d.name), d.key);
      b.addEventListener('click', () => go({ door: d.id, resume: false }));
      b.addEventListener('pointerenter', () => point(b, d));
      b.addEventListener('focus', () => point(b, d));
      b.addEventListener('pointerleave', unpoint);
      b.addEventListener('blur', unpoint);
      return b;
    });
    const seen = m.endings?.filter(e => e.seen).length ?? 0;
    if (seen) {
      const b = kit.button(fill(w.endings, { n: seen, of: m.endings.length }));
      b.addEventListener('click', openSheet);
      buttons.push(b);
    }
    corner.replaceChildren(el('span', 'b-S b-shade', m.again ? w.from : w.played), ...buttons);
    style(corner, { width: '', height: 'auto' });
    sizes.corner = [kit.measure(corner)[0] + 1, Math.round(Math.max(36, 48 * S.u))];
    // what is wrong with the save, or with this computer
    if (m.notes?.length) {
      note.replaceChildren(...m.notes.map(n => el('div', 'b-S', n.text)));
      style(note, { width: '', height: '', padding: 'calc(var(--b-u) * 12px) calc(var(--b-u) * 24px)', textAlign: 'center', maxWidth: `${S.strip.w}px` });
      const [nw, nh] = kit.measure(note);
      sizes.note = [nw + 1, nh];
    } else sizes.note = null;
    if (open) drawSheet();
  }

  function shown(on) {
    veil.hidden = !on;
    head.style.display = on ? 'flex' : 'none';
    if (!on) { unpoint(); close(); built = ''; }
  }

  const dissolve = () => { // the still picture melts into the living world
    if (still.style.visibility !== 'visible') return;
    const secs = glass.calm ? 0 : .6;
    style(still, { transition: `opacity ${secs}s ease-out`, opacity: '0' });
    fades = setTimeout(() => style(still, { visibility: 'hidden' }), secs * 1000 + 20);
  };

  link.on('title', m => {
    const was = model;
    model = m;
    if (!m) {
      shown(false);
      dissolve();
      if (was && sent && step) { link.send('move', { x: 0, y: 1 }); step = { left: STEP }; } // your first step
      return;
    }
    if (!was) { sent = false; wanted = pend = code = step = null; shown(true); }
    if (!m.ready) {
      if (!was) still.style.backgroundImage = `url("${link.still(m.still)}")`;
      clearTimeout(fades);
      style(still, { opacity: '1', visibility: 'visible', transition: 'none' });
    } else dissolve();
    if (was && !was.ready && m.ready && wanted) go(wanted);
  });
  link.on('warning', m => { trouble.warning = Boolean(m); });
  link.on('failed', m => { trouble.failed = Boolean(m); });

  glass.keys.on(10, (cap, down, event) => {
    if (stopped()) { // gone or going. An arrow after your first step: the shared keys walk you from here
      if (down && ARROWS.has(cap) && step?.left) step = null;
      return false;
    }
    if (!down) return false;
    if (event?.repeat) return ARROWS.has(cap) || cap === 'open';
    if (open) return cap !== 'leave' && cap !== 'mute';
    if (ARROWS.has(cap)) {
      slabs()?.hit(cap, cap === 'up', !event?.click); // held: it comes up with the key (lesson.js)
      if (!codeKey(cap) && cap === 'up') {
        if (model.ready) pend = { left: WAIT };
        else go(onward());
      }
      return true;
    }
    if (cap === 'open') { go(onward()); return true; }
    if (cap === 'pick') {
      const d = door(event?.code?.slice(-1));
      if (d) go({ door: d.id, resume: false });
      return true;
    }
    return cap !== 'mute'; // nothing to leave, to open or to read here
  });

  function frame(t, dt) {
    if (old && (oldFor -= dt) <= 0) { old.end(); old = null; }
    if (step?.left && (step.left -= dt) <= 0) { step = null; link.send('move', { x: 0, y: 0 }); }
    if (!model) return;
    if (gauge) {
      const share = Math.max(0, Math.min(1, model.share ?? 0));
      gauge.style.height = `${share * 100}%`;
      upCap.style.color = share > .55 ? 'var(--b-ink)' : '';
    }
    if (model.ready && !sent) slabs()?.title(true);
    if (pend && (pend.left -= dt) <= 0) go(onward());
    if (code && (code.left -= dt) <= 0) { // a second ↑ and nothing more: you meant to set off
      if (code.at === 2) go(onward());
      else code = null;
    }
  }

  return {
    wants() {
      if (!model) return [];
      build();
      const S = glass.sizes(), wants = [];
      if (open) return [{ id: 'title:sheet', side: 'middle', w: sizes.sheet?.[0] ?? S.sheet.w, h: sizes.sheet?.[1] ?? Math.round(S.H / 2), strength: STRENGTH.sheet }];
      wants.push({ id: 'title:panel', side: 'bottom', y: S.panel.y, w: sizes.panel[0], h: sizes.panel[1], strength: STRENGTH.panel });
      wants.push({ id: 'title:doors', side: 'start', foot: true, w: sizes.corner[0], h: sizes.corner[1], strength: STRENGTH.door });
      if (sizes.note) wants.push({ id: 'title:note', side: 'bottom', foot: S.strip.foot, w: sizes.note[0], h: sizes.note[1], strength: STRENGTH.strip });
      if (old) { const want = old.want(); wants.push({ ...want, w: want.w + 1 }); } // 1 px: the measure is rounded
      return wants;
    },
    put(boxes) {
      if (open && !sizes.sheet) drawSheet();
      kit.at(panel, boxes['title:panel'] ?? null);
      kit.at(corner, boxes['title:doors'] ?? null);
      kit.at(note, boxes['title:note'] ?? null);
      kit.at(sheet, boxes['title:sheet'] ?? null);
      old?.put(boxes.old ?? null);
    },
    frame,
    probe: () => ({}),
    size() { built = ''; },
    end() {
      timers.forEach(clearTimeout);
      clearTimeout(fades);
      close();
      old?.end();
      for (const node of [still, veil, head, panel, corner, note, hover, sheet]) node.remove();
    },
  };
}
