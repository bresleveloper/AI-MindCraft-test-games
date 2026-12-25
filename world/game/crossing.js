// The night you sail (design/architecture.md, sections 3 and 7): the chapter 'sea', on the first island. The boat sails
// by itself (sea/view.js); here are the line as it casts off, the glass when you are there and the way on to the Sill.
// PLAY's file; play.js hands over to it.
//   createCrossing(args) → as createPlay's own: main-home.js's `play`
import { createGame } from './core.js';
import { story } from './data.js';
import { newState } from './memory.js';
import { curtain, entryOf, showAddress, startState, turnOver } from './route.js';
import { save } from './save.js';

const CURTAIN = 2.2; // s: the picture before the Sill's page

// somebody who has not played Monday and Tuesday sails anyway: an average two days, as the Sill's door has them
function average(name) {
  const s = newState('sill', story, { name: name || 'Nobody', seed: (Date.now() % 2147483646) + 1 });
  delete s.flags.knocked; // nobody has knocked yet
  return Object.assign(s, { skipped: false });
}

export function createCrossing({ name, stage, ui, places, agent, audio, walker }) {
  const begin = globalThis.__game?.begin ?? {}, entry = save.read(), me = walker.state;
  const from = startState({ ...begin, chapter: 'sea' }, entry) ?? average(name);
  const game = createGame(story, { chapter: 'sea', name: name || undefined, state: from });
  let begun = false, running = false, asked = false, leaving = null, card = null;

  const keeper = save.keeper(() => (begun && !leaving ? entryOf(game, { you: null }) : null));

  function refresh() {
    const h = game.hud(), now = game.card();
    ui.hud(h);
    agent.parts(h.parts);
    places.signs(h.signs);
    ui.card(now);
    if (card && !now) keeper.soon();
    card = now;
    stage.now.card = now?.id ?? null;
  }

  // one command at a time: a try of the lock holds everything until the needle has stopped
  async function send(command) {
    if (running || leaving) return;
    running = true;
    try {
      const events = game.apply(command);
      for (const e of events) {
        if (e.type === 'roll') await ui.roll(e, () => ui.hud(game.hud()));
        else if (e.type === 'line') ui.line(e.text);
        else if (e.type === 'chapter') leaving = { id: e.id, shown: false };
      }
      refresh();
    } catch (e) {
      console.error(`the crossing: ${e?.stack ?? e}`);
    } finally {
      running = false;
    }
  }

  function start() {
    if (begun) return;
    begun = true;
    showAddress(begin, 'sea');
    places.sail?.(); // the sail is up
    game.start(); // the events of the very beginning: a saved card opens with refresh()
    refresh();
    send({ type: 'beat', beat: { card: 'sailing' } }); // "The island gets small behind you."
  }

  return {
    begin: start,
    update() {
      if (!begun) return;
      if (leaving) {
        if (!leaving.shown && !ui.open) {
          leaving.shown = true;
          curtain(leaving.id);
          setTimeout(() => turnOver(entryOf(game, { you: null }), leaving.id), CURTAIN * 1000);
        }
        return;
      }
      if (!asked && places.rider()?.there && !card && !running) { // the glass
        asked = true;
        audio.play('answer');
        send({ type: 'near', id: 'glass' });
      }
    },
    handle() {},
    rename(as) {
      game.state.name = as;
      if (begun) refresh();
    },
    key(e) {
      if (!begun || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.code === 'KeyB' && !ui.open) { if (!e.repeat) send({ type: 'mind' }); return true; }
      return ui.key(e);
    },
    pick: id => send({ type: 'pick', id }),
    leave: () => send({ type: 'leave' }),
    again() { if (asked && !card) send({ type: 'near', id: 'glass' }); },
    home: async () => {}, // at sea there is no hill to go back to
    warm() {},
    get busy() { return true; }, // your feet stand in the boat: the boat does the going
    get target() { return null; },
    get aside() { return null; },
    get carded() { return Boolean(card && !card.self && !card.end); },
    get subject() { return null; },
    get low() { return false; },
    get held() { return false; },
    get mode() { return begun ? 'walk' : 'title'; },
    hooks: {
      get state() { return game.state; },
      get busy() { return running; },
      card: () => card,
      hud: () => game.hud(),
      things: () => game.things(),
      target: () => null,
      at: () => [me.x, me.z],
      pick: id => send({ type: 'pick', id }),
      apply: send,
    },
  };
}
