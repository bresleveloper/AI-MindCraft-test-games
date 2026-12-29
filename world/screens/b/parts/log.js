// WHAT WAS SAID (docs/visual-comm/plan-b.md, 5.12). L: the last 30 lines, each with its name in its colour, the newest at
// the bottom; ↑ ↓ and the wheel scroll. A sheet: the world darkens behind it and the game stands still. Packet B4.
import { STRENGTH } from '../place.js';

const FRAMES = ['leave', 'menu', 'log', 'mind', 'map', 'mute']; // the frame's own, and M: they go on to it
const BUSY = ['title', 'ask', 'curtain', 'warning', 'failed']; // what nothing is opened over
const TONE = { mint: 'b-mint', aside: 'b-dim', caption: 'b-dim' };

export function create(glass) {
  const { kit, link } = glass, { el } = kit;
  const shade = el('div', 'b-at b-off');
  Object.assign(shade.style, { width: '100%', height: '100%', background: 'rgba(10,20,48,.62)', pointerEvents: 'auto' });
  glass.root.prepend(shade); // under the corner's Esc line
  const node = glass.root.appendChild(kit.panel('sheet'));
  node.classList.add('b-at', 'b-off');
  Object.assign(node.style, { display: 'flex', flexDirection: 'column', pointerEvents: 'auto', gap: 'calc(var(--b-u) * 14px)', padding: 'calc(var(--b-u) * 18px) calc(var(--b-u) * 28px)' });

  const title = el('div', 'b-M b-dim'), up = kit.cap('up', { size: 'small' }), down = kit.cap('down', { size: 'small' });
  const caps = el('span', '', up, down), head = el('div', '', title, caps);
  Object.assign(caps.style, { display: 'flex', gap: 'calc(var(--b-u) * 8px)', direction: 'ltr' });
  Object.assign(head.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 'none' });
  const list = el('div');
  Object.assign(list.style, { flex: '1', minHeight: '0', overflowY: 'auto', overscrollBehavior: 'contain', scrollbarWidth: 'thin', scrollbarColor: 'rgba(150,185,255,.45) transparent', display: 'flex', flexDirection: 'column', gap: 'calc(var(--b-u) * 12px)', paddingInlineEnd: 'calc(var(--b-u) * 8px)' });
  node.append(head, list);

  let on = false, drawn = null;

  const atEnd = () => list.scrollTop + list.clientHeight >= list.scrollHeight - 2;
  const bottom = () => { list.scrollTop = list.scrollHeight; ends(); };
  function ends() {
    kit.state(up, list.scrollTop <= 0 ? 'notyet' : 'plain');
    kit.state(down, atEnd() ? 'notyet' : 'plain');
  }
  list.addEventListener('scroll', ends);

  // one line: what was said with its name, what you did in bold behind a bar (gold is only for what can be done), what is
  // told in a paler letter
  function row(l) {
    const line = el('div', `b-M ${TONE[l.kind] ?? ''}`);
    line.style.fontWeight = '500';
    line.style.flex = 'none';
    if (l.kind === 'told') line.style.color = 'var(--b-told)';
    if (l.kind === 'mine') Object.assign(line.style, { fontWeight: '700', borderInlineStart: 'calc(var(--b-u) * 4px) solid var(--b-told)', paddingInlineStart: 'calc(var(--b-u) * 12px)' });
    if (l.name) {
      const who = el('b', '', l.name);
      Object.assign(who.style, { color: l.tint || 'inherit', marginInlineEnd: '.5em' });
      line.append(who);
    }
    const pieces = l.talk?.length ? l.talk : [{ kind: l.kind, text: l.text }];
    for (const [i, p] of pieces.entries()) {
      const piece = el('span', '', p.text);
      if (p.kind === 'told' && l.kind === 'speech') piece.style.color = 'var(--b-told)';
      line.append(...(i ? [' ', piece] : [piece]));
    }
    return line;
  }
  function build() {
    const lines = link.now('log') ?? [];
    drawn = lines;
    title.textContent = glass.game.ui?.log?.title ?? '';
    list.replaceChildren(...(lines.length ? lines.map(row) : [el('div', 'b-M b-dim b-c', glass.game.ui?.log?.empty ?? '')]));
  }

  // its own place: a sheet lies where it lies, whatever stands in the world
  function box() {
    const S = glass.sizes(), w = Math.min(S.sheet.w, S.W - 2 * S.left), h = S.H - 2 * S.sheet.y;
    return [Math.round((S.W - w) / 2), S.sheet.y, w, h];
  }
  function open() {
    const can = link.now('can');
    if (BUSY.some(k => link.now(k)) || (can && !can.includes('log'))) return;
    on = true;
    build();
    shade.classList.remove('b-off');
    kit.at(node, box());
    bottom();
    glass.sheet('log', true);
  }
  function close() {
    if (!on) return;
    on = false;
    shade.classList.add('b-off');
    kit.at(node, null);
    glass.sheet('log', false);
  }

  link.on('log', () => {
    if (!on || link.now('log') === drawn) return;
    const stick = atEnd();
    build();
    if (stick) bottom(); else ends();
  });
  for (const k of BUSY) link.on(k, m => { if (m) close(); });

  glass.keys.on(30, (cap, down_, event) => {
    if (!on || !down_ || !cap || FRAMES.includes(cap)) return false;
    if (cap === 'up' || cap === 'down') {
      list.scrollTop += (cap === 'down' ? 1 : -1) * Math.round(glass.sizes().M * 2.8);
      ends();
    }
    return true; // nothing else does anything while the sheet is up
  });

  return {
    wants() {
      if (!on) return [];
      const [, y, w, h] = box();
      return [{ id: 'log', side: 'middle', w, h, y, strength: STRENGTH.sheet }];
    },
    put() { if (on) { kit.at(node, box()); ends(); } },
    probe: () => ({}),
    toggle() { if (on) close(); else open(); },
    close,
    size() { if (on) { kit.at(node, box()); bottom(); } },
    end() { node.remove(); shade.remove(); },
  };
}
