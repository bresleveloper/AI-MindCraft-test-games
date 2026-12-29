// An end card waits: the world answers an ending first (docs/visual-comm/plan-b.md, 3.6). Today's numbers.
export const END_WAIT = 1200; // ms: then the card comes
export const SAIL = 4800;     // ms: this long when you see yourself drift off by boat
export const WINDOW = 9000;   // ms: and this long when you sail to the Window: it has to open first
export const SOONER = 1500;   // ms: from then on "go on" brings the card of a boat's ending at once

// arrive(model): the card comes. The clock is handed in
export function createFinish({ now, later, stop }, arrive) {
  let waiting = null; // { model, sails, since, timer }
  const come = () => {
    const { model } = waiting;
    waiting = null;
    arrive(model);
  };
  return {
    get waiting() { return Boolean(waiting); },
    // a second end card while one waits takes its place, and waits no longer for it
    wait(model) {
      if (waiting) { waiting.model = model; return; }
      const sails = /^(adrift|window)/.exec(model.end.id)?.[1]; // you see yourself leave
      waiting = { model, sails, since: now(), timer: later(come, sails === 'window' ? WINDOW : sails ? SAIL : END_WAIT) };
    },
    forget() {
      if (!waiting) return;
      stop(waiting.timer);
      waiting = null;
    },
    // for who has seen enough of the boat. → the card has come
    hurry() {
      if (!waiting?.sails || now() - waiting.since < SOONER) return false;
      stop(waiting.timer);
      come();
      return true;
    },
  };
}
