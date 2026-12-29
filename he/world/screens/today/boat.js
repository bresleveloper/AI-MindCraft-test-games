// The bar of the sailing boat (acts/sail.js) as today's set draws it: what to do now, the three keys (lit while held),
// the speed and the clock. It hears the state `boat`, told in every frame. A copy of the page half of acts/sail.js.
// SCREEN's file.
//   create(root, link) → { frame(t, dt), size(w, h), end() }
//   boat: { say, bad, input: { left, right, lean, letGo }, knots, fast (0 to 1; 1: as fast as the boat gets), time (s) }
import { el } from './hud/frame.js';

const SAY = { steer: 'steer', lean: 'lean', letGo: 'let go', knots: '{n} knots' };
Object.assign(SAY, {"steer":"לנווט","lean":"להישען","letGo":"לשחרר","knots":"{n} קשר"});
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const CSS = `
.sailbar { position: absolute; z-index: 3; left: 50%; bottom: .9em; translate: -50% 0; display: flex; align-items: center; gap: 1.2em;
  box-sizing: border-box; max-width: 96vw; padding: .4em 1.1em; border-radius: 1.4em; background: rgba(5, 12, 34, .82); white-space: nowrap;
  box-shadow: 0 0 0 1px rgba(150, 185, 255, .24); color: #EAF4FF; user-select: none; pointer-events: none; }
.sailbar .sb-say { font-weight: 600; min-width: 17em; text-align: center; }
.sailbar .sb-say.sb-bad { color: #FF9A5C; }
.sailbar .sb-key { font-size: var(--small, .86em); color: var(--dim, #BFD0EA); }
.sailbar kbd { display: inline-block; min-width: 1.5em; margin-inline-end: .25em; padding: 0 .3em; border: .1em solid rgba(150, 185, 255, .55); border-radius: .35em; text-align: center; font: inherit; color: #EAF4FF; }
.sailbar kbd.sb-on { background: #8FF5E1; border-color: #8FF5E1; color: #06122A; }
.sailbar .sb-speed { min-width: 4.6em; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; color: #FFB84D; }
.sailbar .sb-speed.sb-fast { color: #FFFFFF; text-shadow: 0 0 .5em #FFB84D; }
.sailbar .sb-time { font-variant-numeric: tabular-nums; color: var(--dim, #BFD0EA); }
#game.reading > .sailbar, #game.sheeted > .sailbar { display: none; }
@media (max-width: 62em) { .sailbar .sb-key { display: none; } }
@media (max-width: 40em) { .sailbar .sb-say { min-width: 0; font-size: var(--small, .86em); } }
`;

// one sheet of looks, put in the page once
function looks(id, css) {
  if (document.getElementById(id)) return;
  document.head.append(Object.assign(document.createElement('style'), { id, textContent: css }));
}

// the bar on the page, made when the boat is first told
function make(root) {
  looks('sail-bar', CSS);
  const say = el('span', 'sb-say'), speed = el('span', 'sb-speed'), time = el('span', 'sb-time');
  const kbd = Object.fromEntries(Object.entries({ left: '← A', right: '→ D', lean: '↑ W', letGo: '↓ S' }).map(([name, caps]) => [name, el('kbd', '', caps)])); // both, as NEXT names them
  const key = (word, ...caps) => el('span', 'sb-key', caps, el('span', '', word));
  const box = el('div', 'sailbar', say, key(SAY.steer, kbd.left, kbd.right), key(SAY.lean, kbd.lean), key(SAY.letGo, kbd.letGo), speed, time);
  root.append(box);
  let drawn = '';
  return {
    set(m) {
      const now = JSON.stringify(m);
      if (now === drawn) return;
      drawn = now;
      say.textContent = m.say;
      say.classList.toggle('sb-bad', Boolean(m.bad));
      for (const [name, cap] of Object.entries(kbd)) cap.classList.toggle('sb-on', Boolean(m.input[name]));
      speed.textContent = fill(SAY.knots, { n: m.knots });
      speed.classList.toggle('sb-fast', m.fast >= 1);
      time.textContent = clock(m.time);
    },
    remove() { box.remove(); },
  };
}

export function create(root, link) {
  let bar = null;
  const off = link.on('boat', m => {
    if (!m) { bar?.remove(); bar = null; return; }
    bar ??= make(root);
    bar.set(m);
  });
  return {
    frame() {},
    size() {},
    end() {
      off();
      bar?.remove();
      bar = null;
    },
  };
}
