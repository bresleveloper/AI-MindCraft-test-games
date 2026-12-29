// Keys and mouse in, intents out: the same for every set (docs/visual-comm/plan-b.md, packet A2). Keys are read by their
// place on the board (event.code), so they work in a Hebrew layout. Each key is a cap; what the set does not take itself
// goes to the game as an intent. Everything is let go when the window loses focus.
//   createKeys(canvas, link, { take, typing, page }) → { held, front(), off() }
//   take(cap, down, event) → true: the set used it itself. 'page': it is the browser's, as with Enter on a button in
//   focus: nothing is stopped and nothing is sent. cap is null for a key that has none, so that a set can also hear "any
//   key". typing(): letters go to a field, and the arrows still walk. canvas: the picture, for the mouse (null: no
//   mouse). page: what is listened on (a test hands in its own)
const CAPS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'jump', KeyQ: 'ping', ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash', KeyE: 'grab', KeyF: 'call', // X too: five times Shift opens a window of Windows
  Enter: 'open', NumpadEnter: 'open', Escape: 'leave', KeyB: 'mind', KeyR: 'home', Tab: 'map', KeyV: 'menu', KeyL: 'log',
  KeyM: 'mute', KeyN: 'rename', KeyH: 'hide',
};
export const capOf = code => CAPS[code] ?? (/^(?:Digit|Numpad)[1-9]$/.test(code) ? 'pick' : null);

const NOTCH = 2; // m nearer or farther for one step of the mouse wheel
const WALK = ['up', 'down', 'left', 'right'];
const VERBS = ['ping', 'dash', 'grab', 'call'];
const ARROW = /^Arrow(?:Up|Down|Left|Right)$/;

export function createKeys(canvas, link, { take = () => false, typing = () => false, page = globalThis } = {}) {
  const down = new Map();   // key code → cap: the walking keys and the leap, while they are held
  const held = new Set();   // the caps that are held now, also 'steer' while the right button is down
  let buttons = 0, at = null, sent = '0,0', leaping = false, afloat = false;

  const send = (intent, data) => link.send(intent, data);
  // both buttons run forward; not while the boat's bar is up (the state `boat`): its helm is the keys' alone
  const running = () => buttons === 3 && !afloat;
  const has = cap => [...down.values()].includes(cap) || (cap === 'up' && running());
  function retell() {
    held.clear();
    for (const cap of down.values()) held.add(cap);
    if (running()) held.add('up');
    if (buttons & 2) held.add('steer');
    const x = Number(has('right')) - Number(has('left')), y = Number(has('up')) - Number(has('down'));
    const both = has('up') && has('down'), now = `${x},${y}${both ? ',both' : ''}`; // they come to y 0, so it is said too
    if (now === sent) return;
    sent = now;
    send('move', both ? { x, y, both } : { x, y });
  }
  function unleap() {
    if (!leaping || has('jump')) return;
    leaping = false;
    send('jump', { down: false });
  }
  function hold(now) {
    const was = buttons;
    buttons = now;
    if (!was !== !now) {
      send('look', { dx: 0, dy: 0, held: now > 0 });
      page.document?.body?.classList.toggle('dragging', now > 0);
    }
    retell();
  }
  function release() {
    down.clear();
    unleap();
    if (buttons) hold(0);
    else retell();
  }

  function keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const cap = capOf(e.code);
    if (typing() || e.target?.type === 'text') { // letters go to the field: only the arrows walk
      if (ARROW.test(e.code)) walk(e, cap);
      return;
    }
    const used = take(cap, true, e);
    if (used === 'page') return;
    if (used === true) {
      e.preventDefault();
      release();
      return;
    }
    if (!cap) return;
    if (WALK.includes(cap)) walk(e, cap);
    else if (cap === 'jump') {
      e.preventDefault(); // the page never scrolls
      down.set(e.code, cap);
      retell();
      if (e.repeat || leaping) return;
      leaping = true;
      send('jump', { down: true });
    } else if (e.repeat) return;
    else if (VERBS.includes(cap)) send('press', { what: cap });
    else if (cap === 'rename') {
      e.preventDefault(); // or the n lands in the field
      release();
      send('rename');
    } else if (['open', 'leave', 'mind', 'home', 'mute'].includes(cap)) send(cap);
  }
  function walk(e, cap) {
    e.preventDefault();
    down.set(e.code, cap);
    retell();
  }
  function keyup(e) {
    take(capOf(e.code), false, e);
    if (!down.delete(e.code)) return;
    unleap();
    retell();
  }

  const onBlur = () => release();
  const onHidden = () => { if (page.document.hidden) release(); };
  const onMenu = e => e.preventDefault();
  const listen = () => {
    page.addEventListener('keydown', keydown);
    page.addEventListener('keyup', keyup);
  };
  const unlisten = () => {
    page.removeEventListener('keydown', keydown);
    page.removeEventListener('keyup', keyup);
  };
  listen();
  page.addEventListener('blur', onBlur);
  page.document?.addEventListener('visibilitychange', onHidden);
  const offBoat = link.on?.('boat', model => {
    if (Boolean(model) === afloat) return;
    afloat = Boolean(model);
    retell(); // both buttons may be down as the bar comes or goes
  });

  const mouse = {
    pointerdown(e) {
      canvas.setPointerCapture?.(e.pointerId);
      at = [e.clientX, e.clientY];
      hold(e.buttons & 3);
    },
    pointermove(e) {
      if (!buttons) return;
      hold(e.buttons & 3); // the second button arrives as a move
      if (buttons) send('look', { dx: e.clientX - at[0], dy: e.clientY - at[1], held: true });
      at = [e.clientX, e.clientY];
    },
    pointerup: e => hold(e.buttons & 3),
    pointercancel: () => hold(0),
    wheel(e) {
      e.preventDefault();
      send('zoom', { by: NOTCH * Math.sign(e.deltaY) });
    },
  };
  if (canvas) {
    for (const [type, fn] of Object.entries(mouse)) canvas.addEventListener(type, fn, type === 'wheel' ? { passive: false } : undefined);
    page.addEventListener('contextmenu', onMenu);
  }

  return {
    held,
    front() { // listeners that came since go first, so that one of them can keep a key to itself
      unlisten();
      listen();
    },
    off() {
      release();
      offBoat?.();
      unlisten();
      page.removeEventListener('blur', onBlur);
      page.document?.removeEventListener('visibilitychange', onHidden);
      if (!canvas) return;
      for (const [type, fn] of Object.entries(mouse)) canvas.removeEventListener(type, fn);
      page.removeEventListener('contextmenu', onMenu);
    },
  };
}
