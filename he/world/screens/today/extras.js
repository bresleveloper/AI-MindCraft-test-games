// The smaller things that today's game laid over the world from outside ui.js (docs/visual-comm/plan-b.md, 3.9), each a
// copy of what did it, drawn out of a state: the notice of a slow or missing graphics card (boot.js) and of a world that
// did not load, the curtain between two chapters (game/route.js), a film's "go on" and the walking keys of the big island
// (game/hand.js), the rule of a race and E or F where you look (game/isle.js), the dark and the white (game/beside.js,
// sea/played.js, out/dom.js) and the black of the drill (game/isle.js). Packet A2.
//   const extras = createExtras(root, link, { words, restack }); // root: #game. words: create()'s. restack(): ui.js's
//   extras.frame();   // each frame
//   extras.end();
import { createDraw } from './draw.js';

export const SAY = { ride: 'Ride the cable', call: 'Call out. Heads turn.' };
Object.assign(SAY, {"ride":"לגלוש על הכבל","call":"לקרוא בקול. ראשים מסתובבים."});
const KNOWN = 15; // m walked, and one leap: how to walk is known, and its line goes (as ui.js on the first island)
const FONT = 'Rubik,"Segoe UI",sans-serif';
// the dark and the white, as each world had them
const DARK = {
  out: { dark: '#020309', white: '#FFF5E4', ease: 'ease' }, // out/party.css
  sea: { dark: '#05070D', white: 'radial-gradient(circle at 50% 55%,rgba(226,240,255,.96),rgba(120,150,210,.92))', ease: 'ease-out' }, // sea/played.js
  land: { dark: '#05070D', white: '#E9F2FF', ease: 'ease' }, // game/beside.js
};

export function createExtras(root, link, { words = {}, restack = () => {} } = {}) {
  const make = (tag, more, ...inside) => {
    const node = Object.assign(document.createElement(tag), more);
    node.append(...inside);
    return node;
  };
  const world = () => link.now('settings')?.world;

  // ---- the notice over everything: the computer is slow, or cannot draw at all ----
  let warn = null, eating = null;
  function unwarn() {
    warn?.remove();
    warn = null;
    if (eating) removeEventListener('keydown', eating, true);
    eating = null;
  }
  function warning(m) {
    unwarn();
    if (!m) return;
    const line = (text, className = '') => make('p', { textContent: text, className });
    warn = make('section', { id: 'warning' }, line(m.text, 'what'), ...m.fix.map(text => line(text)), ...(m.still ? [line(m.still)] : []));
    warn.setAttribute('role', 'alertdialog');
    const label = m.kind === 'slow' ? words.ui?.warning?.close : m.anyway ? words.ui?.warning?.anyway : null;
    if (label) {
      const button = make('button', { type: 'button', textContent: label });
      button.addEventListener('click', () => link.send('warning', { go: true }));
      warn.append(button);
      // while it lies over the game, the keys are its own: they must not answer a card that you cannot see. Enter and
      // Escape press its button. The browser's keys (F5, Ctrl with something) stay the browser's
      eating = e => {
        if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && ['Enter', 'NumpadEnter', 'Escape'].includes(e.code)) button.click();
      };
      addEventListener('keydown', eating, true); // before the set's keys hear them
    }
    document.body.append(warn);
  }

  // ---- the world did not load: index.html's own line (styles.css), made where a page has none ----
  let gone = null, mine = null;
  function failed(m) {
    if (!m) {
      if (gone) gone.hidden = true;
      gone = null;
      return;
    }
    gone = document.getElementById('failed') ?? (mine = document.body.appendChild(make('p', { id: 'failed' })));
    gone.textContent = m.text;
    gone.hidden = false;
  }

  // ---- the picture between two chapters: the title of the next one, on night or on daylight ----
  let curtain = null;
  function curtainCame(m) {
    curtain?.remove();
    curtain = null;
    if (!m) return;
    const el = make('div', { dir: 'auto' });
    el.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;'
      + `gap:.5em;pointer-events:none;opacity:0;transition:opacity 1.2s ease-in;font:600 1.5rem/1.3 ${FONT};`
      + `text-align:center;background:${m.light ? '#FFF7E6' : '#05070D'};color:${m.light ? '#4A3310' : '#FFE3AE'}`;
    for (const [tag, text, size] of [['small', m.when, '.7em'], ['b', m.title, '1.3em'], ...m.lines.map(text => ['span', text, '.8em'])]) {
      const line = make(tag, { textContent: text });
      line.style.fontSize = size;
      el.append(line);
    }
    document.body.append(el);
    curtain = el;
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '1'; }));
  }

  // ---- how to go on, where a film only waits: at the foot of the picture, apart from what is next ----
  let hintBox = null;
  function film(m) {
    const text = m?.hint ?? '';
    if (text && !hintBox) {
      hintBox = root.appendChild(make('p', { className: 'show-hint', dir: 'auto' })); // ui.css
      hintBox.style.cssText = 'position:absolute;inset-block-end:1rem;inset-inline-end:1rem;margin:0;padding:.35em .8em;pointer-events:none;'
        + `border-radius:.6em;background:#05070DB0;color:#CFE0FF;font:600 .95rem/1.3 ${FONT}`;
    }
    if (hintBox) Object.assign(hintBox, { textContent: text, hidden: !text });
    if (text) restack(); // a long line came while it was away (ui.js, stack)
    walking();
  }

  // ---- the one rule of a race, up from the moment the other comes until the end. Not under a card ----
  let ruleBox = null;
  function rule() {
    const text = link.now('rule'), on = Boolean(text) && !link.now('card');
    if (on && !ruleBox) {
      ruleBox = root.appendChild(make('div', {}));
      ruleBox.style.cssText = 'position:absolute;top:.75em;left:50%;translate:-50% 0;z-index:1;max-width:21em;pointer-events:none;'
        + 'padding:.4em 1em;border-radius:14px;background:rgba(12,18,44,.9);border:1px solid #E8C15A;color:#fff;'
        + 'font-weight:600;text-align:center;line-height:1.3';
    }
    if (!ruleBox) return;
    if (text) ruleBox.textContent = text;
    ruleBox.hidden = !on;
  }

  // ---- E and F where you look, on the big island: E while a cable is in reach, else F where a call helps (`can`) ----
  let keyHint = null, hinted = '';
  function can() {
    const caps = link.now('can') ?? [];
    const key = world() !== 'isle' ? '' : caps.includes('grab') ? 'E' : caps.includes('call') ? 'F' : '';
    if (key === hinted) return;
    hinted = key;
    keyHint ??= root.appendChild(make('p', { className: 'keyhint' })); // ui.css
    keyHint.hidden = !key;
    if (key) keyHint.replaceChildren(make('kbd', { textContent: key }), key === 'E' ? SAY.ride : SAY.call);
  }

  // ---- how to walk, until you have: the big island's screen says no keys (the first island's come from ui.js). A box of
  // its own at the right foot, clear of the outline of you; not while a film holds your feet or a name is asked ----
  let keysBox = null, sized = null, walked = 0, leapt = false, was = null;
  function walking() {
    if (world() !== 'isle' || !link.now('hud')) {
      if (keysBox) keysBox.style.display = 'none';
      return;
    }
    if (!keysBox) {
      const keys = createDraw({ ui: words.ui, endings: {} }).keys();
      Object.assign(keys.style, { position: 'static', maxWidth: 'none', justifyContent: 'flex-end' });
      keysBox = root.appendChild(make('div', { className: 'isle-keys' }, keys));
      keysBox.style.cssText = 'position:absolute;inset-inline-end:.9em;bottom:.8em;justify-content:flex-end';
      // a film takes the hints away and gives them back after its next line is up, and they wrap as your panels come
      sized = new ResizeObserver(() => restack());
      sized.observe(keysBox);
    }
    const display = link.now('film') || link.now('ask') ? 'none' : 'flex';
    if (keysBox.style.display !== display) keysBox.style.display = display;
    keysBox.firstChild.classList.toggle('learnt', leapt && walked >= KNOWN);
  }

  // ---- the dark, and the white: as far as `to`, in `secs`. The drill is black, with no key that presses anything away ----
  let veil = null, fading = 0, last = 0, black = null, eat = null;
  function drill() {
    if (black) return;
    black = document.body.appendChild(make('div', { className: 'drill-black' }));
    black.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000;cursor:none';
    eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    addEventListener('keydown', eat, true); // before the set's keys hear it
    document.activeElement?.blur?.();
  }
  function undrill() {
    black?.remove();
    black = null;
    if (eat) removeEventListener('keydown', eat, true);
    eat = null;
  }
  const outside = () => Boolean(link.now('out')) || world() === 'out';
  // outside it lies under what out.js lays over the world (.out-layer) and so under everything else; on the island and at
  // sea over all but the curtain
  const depth = () => { if (veil) veil.style.zIndex = outside() ? '-1' : '30'; };
  function dark(m) {
    if (m?.why === 'blackout') m = null; // the island darkens itself (game/isle.js): today no veil lies over it
    if (m?.why === 'drill' && m.to > 0) { drill(); return; }
    undrill();
    clearTimeout(fading);
    if (!m) { // it has gone: the veil thins, and then goes
      if (!veil) return;
      veil.style.opacity = '0';
      fading = setTimeout(() => { veil.remove(); veil = null; }, 1000 * last);
      return;
    }
    const paint = DARK[outside() ? 'out' : world() === 'sea' ? 'sea' : 'land'];
    if (!veil) {
      veil = root.appendChild(make('div', {}));
      veil.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0';
      void veil.offsetWidth; // it has to have been nothing, or it does not fade in
    }
    last = Math.max(.18, m.secs);
    veil.style.transition = m.secs ? `opacity ${m.secs}s ${paint.ease}` : 'none';
    veil.style.background = m.white ? paint.white : paint.dark;
    depth();
    veil.style.opacity = String(m.to);
  }

  const offs = [
    link.on('warning', warning),
    link.on('failed', failed),
    link.on('curtain', curtainCame),
    link.on('film', film),
    link.on('rule', rule),
    link.on('card', rule),
    link.on('can', can),
    link.on('settings', () => { can(); walking(); depth(); }),
    link.on('hud', walking),
    link.on('ask', walking),
    link.on('out', depth),
    link.on('dark', dark),
    link.on('did', d => { if (d.who === 'you' && d.what === 'jump') leapt = true; }),
  ];

  return {
    frame() {
      const you = link.you();
      if (you) {
        const step = was ? Math.hypot(you.x - was.x, you.z - was.z) : 0;
        if (step < 5) walked += step; // a warp is not a walk
        was = { x: you.x, z: you.z };
      }
      walking();
    },
    end() {
      for (const off of offs) off();
      unwarn();
      undrill();
      clearTimeout(fading);
      sized?.disconnect();
      if (gone) gone.hidden = true;
      for (const node of [mine, curtain, hintBox, ruleBox, keyHint, keysBox, veil]) node?.remove();
    },
  };
}
