// THE KEYS of design B (docs/visual-comm/plan-b.md, 5.18 and 5.19). The shared keys read them and send the intents; this adds
// what B shows of a press: the cap goes down, and sounds; a press the game does not take shakes it and is silent; a part
// takes the keys it uses itself; and whatever has a cap can be clicked.
import { createKeys as shared } from '../shared/keys.js';

export function createKeys({ layer, link, kit, canvas = null }) {
  const takers = []; // { rank, fn(cap, down, event) → true: used }
  let typing = () => false, waiting = null, pressing = false; // waiting: the caps of the press whose answer we wait for
  const visible = node => node.getClientRects().length > 0 && !node.closest('.b-off');
  const caps = (name, event) => [...layer.querySelectorAll(`[data-cap="${name}"]`)]
    .filter(node => visible(node) && (name !== 'pick' || !event?.code || node.textContent.trim() === event.code.slice(-1)));

  const take = (cap, down, event) => {
    if (down && cap && !event?.repeat) {
      const found = caps(cap, event);
      found.forEach(kit.press); // down on the next frame
      waiting = found.length ? found : null;
    }
    pressing = Boolean(down && !event?.click); // a key of the board, not a click: what is picked now was picked by 'key'
    try {
      for (const { fn } of takers) if (fn(cap, down, event) === true) {
        if (waiting) link.sound('key');
        waiting = null;
        return true;
      }
    } finally { pressing = false; }
    if (!down) waiting = null;
    return false;
  };
  // the shared keys send through here, so that the answer to a press is seen
  const send = (intent, data) => {
    const taken = link.send(intent, data);
    if (waiting) {
      if (taken === false) waiting.forEach(kit.shake);
      else link.sound('key');
      waiting = null;
    }
    return taken;
  };

  const tap = (x, y) => () => { send('move', { x, y }); setTimeout(() => link.send('move', { x: 0, y: 0 }), 200); };
  const press = what => () => send('press', { what });
  const CLICK = {
    leave: () => send('leave'), open: () => send('open'), mind: () => send('mind'), home: () => send('home'), goOn: () => send('goOn'),
    rename: () => send('rename'), mute: () => send('mute'), ping: press('ping'), dash: press('dash'), grab: press('grab'), call: press('call'),
    jump: () => { send('jump', { down: true }); setTimeout(() => link.send('jump', { down: false }), 120); },
    up: tap(0, 1), down: tap(0, -1), left: tap(-1, 0), right: tap(1, 0),
  };
  // a click on a cap, or on a row that stands for one (data-press: the Esc line), is a press of that key. Answers and doors
  // are their parts'
  const click = e => {
    const at = e.target.closest?.('[data-cap], [data-press]');
    if (!at || e.target.closest('[data-id], [data-go]')) return;
    const name = at.dataset.cap ?? at.dataset.press;
    if (!take(name, true, { click: true })) CLICK[name]?.();
  };
  layer.addEventListener('click', click);

  const keys = shared(canvas, { ...link, send }, { take, typing: () => typing() });
  return {
    // a part that uses keys itself: the higher rank is asked first. → stop taking
    on(rank, fn) {
      const entry = { rank, fn };
      takers.push(entry);
      takers.sort((a, b) => b.rank - a.rank);
      return () => { const i = takers.indexOf(entry); if (i >= 0) takers.splice(i, 1); };
    },
    typing(fn) { typing = fn; }, // fn(): letters go to a field
    get pressing() { return pressing; }, // a key is being handled: pick is sent with by 'key' (glass.link sees to it)
    held: keys.held,
    front: () => keys.front(),
    off() { layer.removeEventListener('click', click); keys.off(); },
  };
}
