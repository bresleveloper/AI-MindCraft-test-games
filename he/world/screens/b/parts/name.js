// THE NAME (docs/visual-comm/plan-b.md 5.7, 5.8): while the game asks, a real text field hangs over your head with a gold
// Enter beside it. Each letter lands with a note, the arrows still walk, Enter with nothing typed is taken at once, and
// when you are asked again with N, Esc keeps the name you had. The field never stands without its question: the lesson's
// panel says it, else the gold panel does. Packet B3.
import { STRENGTH } from '../place.js';

const MAX = 12; // letters, as the game counts them
const clean = text => Array.from(String(text)).slice(0, MAX).join('');

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const field = el('input'), enter = kit.cap('open', { state: 'now' });
  Object.assign(field, { type: 'text', autocomplete: 'off', spellcheck: false, dir: 'auto' });
  Object.assign(field.style, {
    pointerEvents: 'auto', userSelect: 'text', textAlign: 'center', outline: 'none', font: 'inherit', fontWeight: '700',
    color: 'var(--b-white)', caretColor: 'var(--b-gold)', background: 'var(--b-now)', border: '2px solid rgba(200,222,255,.6)',
    borderRadius: 'calc(var(--b-u) * 12px)', fontSize: 'var(--b-M)', padding: '0 .5em',
  });
  const box = el('div', 'b-at b-off', field, enter);
  Object.assign(box.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 14px)' });
  glass.root.append(box);

  let asking = null; // { why, keeps, typed }
  let size = [0, 0], drawn = '', unesc = null, refocus = 0, panelTold = false, lesson = null;

  function close() {
    if (!asking) return;
    asking = null;
    unesc?.();
    unesc = null;
    clearTimeout(refocus);
    field.blur();
    if (panelTold) glass.get('panel')?.set('ask', null);
    panelTold = false;
  }
  function answer(text) {
    if (!asking) return;
    const { keeps } = asking;
    close();
    // nothing typed: the name you had, or the stand-in ("Nobody. Me too.")
    link.send('name', { text: clean(text).trim() || keeps || glass.words('start').nobody });
  }

  field.addEventListener('input', () => {
    const text = clean(field.value);
    if (text !== field.value) field.value = text;
    if (!asking) return;
    const typed = text.trimStart(), n = Array.from(typed).length;
    if (n > asking.typed) link.sound('line', { step: n - 1 }); // every letter lands with a note
    asking.typed = n;
    link.send('typing', { text: typed });
  });
  field.addEventListener('keydown', e => {
    if (!asking || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) answer(field.value); }
    else if (e.key === 'Escape' && asking.keeps) { e.preventDefault(); answer(''); } // called off
  });
  // the field keeps the letters while the question is up
  field.addEventListener('blur', () => { refocus = setTimeout(() => asking && field.focus({ preventScroll: true }), 0); });

  link.on('lesson', m => { lesson = m; });
  // "Type a name, then [Enter]": at the first asking too, when no lesson's panel says it (the part may come after the field)
  function question() {
    const ask = !(lesson?.id === 'name' && lesson.go), panel = glass.get('panel');
    if (ask === panelTold || !panel) return;
    panelTold = ask;
    panel.set('ask', ask ? { text: glass.words('start').rename, must: true } : null);
  }
  link.on('ask', model => {
    if (!model) return close(); // the game has its answer
    if (asking) return;
    asking = { why: model.why, keeps: model.why === 'rename' ? model.kept : '', typed: 0 };
    field.value = '';
    drawn = '';
    if (asking.keeps) unesc = glass.esc(kit.word('close'), () => answer('')); // asked again: Esc closes this first
  });
  glass.keys.typing(() => Boolean(asking));
  glass.keys.on(20, (cap, down, event) => { // a click on the Enter beside the field
    if (!asking || cap !== 'open' || !down) return false;
    if (!event?.repeat) answer(field.value);
    return true;
  });

  // over your head, and to the side of the other one, so that the tail of what it says does not run through the field.
  // Clear of what it says too (lesson.js tells where that lies): beside it on your side, or else under it or over it
  const meets = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  function overYou() {
    const you = link.where('you'), [w, h] = size;
    if (!you || you.out || you.ahead === false) return null;
    const S = glass.sizes(), other = link.where('other'), gap = Math.round(10 * S.u);
    let x = you.x - w / 2;
    if (other && !other.out && other.ahead !== false && other.x + (other.r ?? 0) > x && other.x - (other.r ?? 0) < x + w) {
      x = other.x >= you.x ? other.x - (other.r ?? 0) - gap - w : other.x + (other.r ?? 0) + gap;
    }
    const y = you.y - (you.r ?? 0) - S.gap - h;
    const fit = (x, y) => [Math.round(Math.max(S.left, Math.min(S.W - S.left - w, x))), Math.round(Math.max(S.top, Math.min(S.foot - h, y))), w, h];
    const at = fit(x, y), said = glass.get('said')?.();
    if (!said || !meets(at, said)) return at;
    const [sx, sy, sw, sh] = said;
    return [fit(sx + sw / 2 >= you.x ? sx - gap - w : sx + sw + gap, y), fit(x, sy + sh + gap), fit(x, sy - gap - h)].find(b => !meets(b, said)) ?? at;
  }

  return {
    wants() {
      if (!asking) return [];
      question();
      const S = glass.sizes(), key = `${S.W}x${S.H}`;
      if (key !== drawn) {
        drawn = key;
        Object.assign(field.style, { width: `${S.px(320, 220)}px`, height: `${S.px(52, 36)}px` });
        size = kit.measure(box).map(v => v + 2);
      }
      return [{ id: 'name:field', side: 'world', how: 'over', ref: 'you', w: size[0], h: size[1], strength: STRENGTH.panel }];
    },
    put(boxes) {
      const S = glass.sizes(), was = box.classList.contains('b-off');
      // the keys go to the field while the question is up, so it is never out of sight: you unseen, it takes the middle
      const to = asking ? overYou() ?? boxes['name:field'] ?? [Math.round((S.W - size[0]) / 2), Math.round(S.H * .3), ...size] : null;
      kit.at(box, to);
      if (to && was) field.focus({ preventScroll: true });
    },
    frame() {},
    probe: () => ({}),
    size() { drawn = ''; },
    end() {
      close();
      box.remove();
    },
  };
}
