// Keys and mouse. Keys are read by their place on the board (e.code), so WASD works on any layout.
// Everything is let go when the window loses focus.
const MOVE = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
// the new verbs, each true once for each press. X dashes too: five times Shift opens a window of Windows
const VERBS = { KeyQ: 'ping', ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'dash', KeyE: 'grab', KeyF: 'call' };
const NOTCH = 2; // m nearer or farther for one step of the mouse wheel

export function createInput(canvas, on) {
  const keys = new Set(), pressed = new Set();
  let jumpPressed = false, buttons = 0, at = null;

  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // What is open on the screen is asked first: on.key says true if the key was for it. Never for a key written into
    // the name field, not even the Enter that ends the name, which would else also pick on the first card
    if (e.target?.type !== 'text' && on.key?.(e)) {
      on.gesture();
      e.preventDefault();
      release();
      return;
    }
    if (on.asking()) { // while the name is open, keys only write. A card or the first screen is up: M still mutes
      on.gesture(); // any key starts the sound: the first screen has its own music
      if (e.code === 'KeyM' && !e.repeat && e.target?.type !== 'text') on.mute();
      return;
    }
    const move = MOVE[e.code], jump = e.code === 'Space', verb = VERBS[e.code];
    if (move || jump) e.preventDefault(); // the page never scrolls
    on.gesture();
    if (move || jump) {
      keys.add(e.code);
      if (jump && !e.repeat) jumpPressed = true;
    } else if (!e.repeat) {
      if (verb) pressed.add(verb);
      else if (e.code === 'KeyN') { e.preventDefault(); release(); on.rename(); } // or the n lands in the field
      else ({ KeyM: on.mute, KeyH: on.hide, KeyR: on.home })[e.code]?.();
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));

  const hold = now => {
    if (!now !== !buttons) on.drag(now > 0);
    buttons = now;
    document.body.classList.toggle('dragging', now > 0);
  };
  const release = () => { keys.clear(); pressed.clear(); jumpPressed = false; hold(0); };
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => document.hidden && release());

  canvas.addEventListener('pointerdown', e => {
    on.gesture();
    canvas.setPointerCapture(e.pointerId);
    at = [e.clientX, e.clientY];
    hold(e.buttons & 3);
  });
  canvas.addEventListener('pointermove', e => {
    if (!buttons) return;
    hold(e.buttons & 3); // the second button arrives as a move
    if (buttons) on.look(e.clientX - at[0], e.clientY - at[1]);
    at = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerup', e => hold(e.buttons & 3));
  canvas.addEventListener('pointercancel', () => hold(0));
  canvas.addEventListener('wheel', e => { e.preventDefault(); on.zoom(NOTCH * Math.sign(e.deltaY)); }, { passive: false });
  addEventListener('contextmenu', e => e.preventDefault());

  return {
    release,
    // what is held now; `jump` is true once for each press
    read() {
      const held = { up: false, down: false, left: false, right: false };
      if (on.asking()) { jumpPressed = false; pressed.clear(); return { ...held, jump: false, jumpHeld: false, steer: false }; }
      for (const code of keys) if (MOVE[code]) held[MOVE[code]] = true;
      if (buttons === 3) held.up = true; // both buttons run forward
      const jump = jumpPressed, verbs = Object.fromEntries([...pressed].map(verb => [verb, true]));
      jumpPressed = false;
      pressed.clear();
      return { ...held, ...verbs, jump, jumpHeld: keys.has('Space'), steer: (buttons & 2) > 0 };
    },
  };
}
