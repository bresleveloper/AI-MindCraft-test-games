// The sorting desk (acts/sort.js) as today's set draws it: the belt on the right, the two stamps, the lamps of your
// mistakes and the pips of HOLD. It hears the state `desk` (told in every frame) and the moments `stamp` and `refused`.
// Its buttons say what the keys say: YES and NO are a move to the side, HOLD is jump. A copy of the page half of
// acts/sort.js. SCREEN's file.
//   create(root, link, options) → { frame(t, dt), size(w, h), end() }
//   desk: { paper, n (1 to of; 0: the note before the first paper), of, yes, no, closed, holds, left, wrong, most,
//     streak, p (0 to 1, how far down the belt), holding, why }
import { el } from './hud/frame.js';

const SAY = { card: 'Card {n} of {of}', row: '{n} in a row', holdBelt: 'HOLD THE BELT', space: 'Space' };
Object.assign(SAY, {"card":"כרטיס {n} מתוך {of}","row":"{n} ברצף","holdBelt":"להחזיק את המסוע","space":"רווח"});
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
const clamp = x => Math.max(0, Math.min(1, x));
const STAMP = .45; // s a stamp takes (SORT.stamp in acts/sort.js)
const MINT = '#8FF5E1', ORANGE = '#FF9A5C', GOLD = '#FFB84D';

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

// one sheet of looks, put in the page once
function looks(id, css) {
  if (document.getElementById(id)) return;
  document.head.append(Object.assign(document.createElement('style'), { id, textContent: css }));
}

// the desk on the page, made when the first paper is told
function make(root, link, d) {
  looks('sort-desk', CSS);
  const count = el('span', 'sd-count'), lamps = el('span', 'sd-lamps'), row = el('span', 'sd-row');
  const paper = el('div', 'sd-paper sd-note'), belt = el('div', 'sd-belt', paper);
  const button = (cls, ...inside) => Object.assign(el('button', cls, ...inside), { type: 'button' });
  const yes = button(d.closed ? 'sd-yes sd-crossed' : 'sd-yes', el('kbd', '', '←'), el('span', '', d.yes)), no = button('sd-no', el('span', '', d.no), el('kbd', '', '→'));
  const why = el('p', 'sd-why');
  const pips = Array.from({ length: d.holds }, () => el('i'));
  const holder = d.holds ? button('sd-hold', el('kbd', '', SAY.space), el('span', '', SAY.holdBelt), pips) : null;
  const box = el('div', 'sortdesk', el('header', '', count, lamps, row), belt, el('div', 'sd-buttons', yes, no), holder, why);
  box.setAttribute('role', 'group');
  const to = x => { link.send('move', { x, y: 0 }); link.send('move', { x: 0, y: 0 }); };
  const hold = () => { link.send('jump', { down: true }); link.send('jump', { down: false }); };
  for (const [b, act] of [[yes, () => to(-1)], [no, () => to(1)], [holder, hold]]) {
    if (!b) continue;
    b.addEventListener('mousedown', e => e.preventDefault()); // no button takes the focus
    b.addEventListener('pointerdown', e => { if (e.button === 0) { e.preventDefault(); act(); } });
  }
  root.append(box);
  const flash = b => { b.classList.add('sd-hit'); setTimeout(() => b.classList.remove('sd-hit'), 120); };

  let shown = null, stamped = false, travel = 0, clock = 0, holding = false, score = '', refused = '';
  const room = () => Math.max(0, belt.clientHeight - paper.offsetHeight - 4);

  // the note that stands on the belt before the first paper
  function intro(text) {
    paper.textContent = text;
    paper.className = 'sd-paper sd-note';
    paper.style.transform = 'translateY(2.2em)';
  }
  function deal(d) {
    count.textContent = fill(SAY.card, { n: d.n, of: d.of });
    refused = '';
    paper.getAnimations?.().forEach(a => a.cancel()); // the last one flew off and stays there until this
    paper.textContent = d.paper;
    paper.className = 'sd-paper';
    travel = room();
    paper.style.transform = 'translateY(0)';
    paper.animate?.([{ opacity: 0, translate: '0 -1.4em' }, { opacity: 1, translate: '0 0' }], { duration: 160, easing: 'ease-out' });
  }

  return {
    set(d) {
      const key = `${d.n}\n${d.paper}`;
      if (key !== shown) {
        shown = key;
        stamped = false;
        if (d.n > 0) deal(d);
        else intro(d.paper);
      }
      holding = d.holding;
      box.classList.toggle('sd-held', holding);
      const on = d.n > 0 && !stamped; // a stamped paper has left the belt
      belt.style.setProperty('--near', String(on ? clamp((d.p - .6) / .4) : 0));
      if (on) paper.style.transform = `translateY(${d.p * travel}px)`;
      const now = `${d.wrong} ${d.most} ${d.streak} ${d.left}`;
      if (now !== score) {
        score = now;
        // the lamps only where a mistake too many can happen
        lamps.replaceChildren(...(d.most > 0 && d.most < d.of ? Array.from({ length: d.most }, (_, k) => el('i', k < d.most - d.wrong ? '' : 'sd-out')) : []));
        row.textContent = d.streak >= 3 ? fill(SAY.row, { n: d.streak }) : '';
        if (d.streak >= 3) row.animate?.([{ scale: 1.5 }, { scale: 1 }], 220);
        pips.forEach((pip, k) => pip.classList.toggle('sd-out', k >= d.left));
      }
      const said = d.why ?? refused;
      if (why.textContent !== said) why.textContent = said;
    },
    stamp(said, right, fell) {
      stamped = true;
      if (fell) paper.classList.add('sd-fell');
      else {
        flash(said ? yes : no);
        paper.classList.add(said ? 'sd-yes' : 'sd-no');
        paper.append(el('b', '', said ? yes.querySelector('span').textContent : no.querySelector('span').textContent));
      }
      if (!right) paper.classList.add('sd-wrong');
      const x = fell ? 0 : said ? -120 : 120;
      paper.animate?.([
        { transform: paper.style.transform, offset: 0 },
        { transform: `${paper.style.transform} scale(1.06)`, offset: right ? 0.18 : 0.12 },
        ...(right ? [] : [{ transform: `${paper.style.transform} translateX(-.6em)`, offset: 0.3 }, { transform: `${paper.style.transform} translateX(.6em)`, offset: 0.45 }]),
        { transform: fell ? `translateY(${travel + 220}px) rotate(8deg)` : `${paper.style.transform} translateX(${x}%) rotate(${x / 9}deg)`, opacity: 0, offset: 1 },
      ], { duration: STAMP * 1000 + 60, easing: 'ease-in', fill: 'forwards' });
    },
    refuse(text) {
      refused = text;
      why.textContent = text;
      yes.animate?.([{ translate: '0' }, { translate: '-.5em' }, { translate: '.5em' }, { translate: '0' }], 260);
    },
    // the belt runs, unless it is held
    scroll(dt) {
      if (!holding) clock += dt;
      belt.style.backgroundPositionY = `${(clock * 38) % 1000}px`;
    },
    measure() { travel = room(); },
    remove() { box.remove(); },
  };
}

export function create(root, link) {
  let desk = null;
  const offs = [
    link.on('desk', d => {
      if (!d) { desk?.remove(); desk = null; return; }
      desk ??= make(root, link, d);
      desk.set(d);
    }),
    link.on('stamp', m => desk?.stamp(m.said === 'yes', m.right, m.fell)),
    link.on('refused', m => desk?.refuse(m.text)),
  ];
  return {
    frame(t, dt) { desk?.scroll(dt); },
    size() { desk?.measure(); },
    end() {
      for (const off of offs) off();
      desk?.remove();
      desk = null;
    },
  };
}
