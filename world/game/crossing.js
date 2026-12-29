// The night you sail (design/architecture.md, sections 3 and 7): the chapter 'sea', on the first island. With the show
// `crossing` of sea.json and a real acts/sail.js you sail the boat yourself, through your seven machines, past Roni's
// eye, to the glass; else the boat sails by itself (sea/view.js), as in M1. A miss costs light; after two on one water
// the fog offers to carry you. PLAY's file; play.js hands over to it.
//   createCrossing(args) → as createPlay's own: main-home.js's `play`. args.link: the game's side of api/link.js, what a
// set of screens draws this chapter from; args.begin: boot.js's. args.where: the sign of a set asks where the goal is
import { voyage, waterAt, WATERS } from '../sea/course.js';
import { can } from './can.js';
import { createGame } from './core.js';
import { story } from './data.js';
import words from './data/goals.json' with { type: 'json' };
import { createGoals } from './goal.js';
import { newState } from './memory.js';
import { curtain, entryOf, showAddress, startState, turnOver } from './route.js';
import { save } from './save.js';
import { createPlayer } from './shows.js';
import { speech } from './speech.js';

export const SAY = { fog: 'THE FOG', carry: 'Let the fog carry you', stay: 'Sail it yourself' };
export const linked = true; // a set of screens draws this chapter (docs/visual-comm/plan-b.md, 3.8)
const CURTAIN = 2.2;       // s: the picture before the Sill's page
const MISS = 10, TRIES = 2; // light a miss takes, and the misses on one water after which the fog offers
// the ground of the water, for the goal: flat, open, and a way on it is straight (game/goal.js)
const OPEN = { heightAt: () => 0, clear: () => true, way: (a, b) => [b], TOUCH: {}, SPOTS: {}, LOOK: {} };

// somebody who has not played Monday and Tuesday sails anyway: an average two days, as the Sill's door has them
function average(name) {
  const s = newState('sill', story, { name: name || 'Nobody', seed: (Date.now() % 2147483646) + 1 });
  delete s.flags.knocked; // nobody has knocked yet
  return Object.assign(s, { skipped: false });
}

// a card of this file's own, shaped as cards.js shapes one
function fogCard(text, cost) {
  const row = (id, label, key, tag) => ({
    id, label, key, say: false, tag, note: null, first: null, open: true, why: null, shut: null, seal: null, group: null, head: null, mark: null,
  });
  const tag = cost ? String(story.ui.parts?.cost ?? '').replace('{cost}', cost) : ''; // half of nothing is not offered as a price
  return {
    kind: 'other', id: 'fogCarry', who: '', sub: '', tint: '#FFB84D', calls: null, title: SAY.fog, meta: [], first: null, said: null, you: null,
    body: [text], talk: speech(text, 'the fog'), deltas: [], mint: null, note: null, why: null, duel: null, self: null, end: null,
    options: [row('carry', SAY.carry, '1', tag), row('stay', SAY.stay, '2', '')], habit: null, habitSays: null, leave: null, legend: null, poor: null, lights: null,
  };
}

export function createCrossing({ name, stage, ui, places, agent, audio, walker, link = null, begin = {}, where = null }) {
  const entry = save.read(), me = walker.state;
  const from = startState({ ...begin, chapter: 'sea' }, entry) ?? average(name);
  const game = createGame(story, { chapter: 'sea', name: name || undefined, state: from });
  const show = story.books.sea?.shows?.crossing ?? null; // STORY's: with it the boat is yours to sail
  const again = entry?.state === from && entry?.show?.id === 'crossing' ? entry.show.at : 0; // CONTINUE, on the way
  let begun = false, running = false, asked = false, leaving = null, card = null;
  let how = show ? null : 'adrift'; // 'sailed' or 'adrift'; null while acts/sail.js is on its way
  let sail = null, under = false, told = false, next = null, fog = null, player = null;

  // what the view of the sea asks of us (sea/course.js): the rules, and whether something stands over the picture.
  // Your menu and what was said stop the boat; the map does not
  const menu = () => { const paused = link?.last('pause'); return Boolean(paused?.on) && paused.why !== 'map'; };
  Object.assign(voyage, {
    rules: () => game.state,
    card: () => card,
    covered: () => Boolean(link?.now('title') || link?.now('ask')) || menu(),
    white: model => link?.tell('dark', model),
  });

  if (show) {
    import('../acts/sail.js').then(m => {
      if (!Object.keys(m.FIELDS ?? {}).length) { how = 'adrift'; return; } // a stand-in: it could not sail the boat
      sail = m;
      how = 'sailed';
      voyage.on = true; // before the show's first beat, so that the view leaves the boat to you
      // a gate's line, as a beat: it takes the first of its texts that fits
      voyage.onGate = gate => { const text = story.books.sea.scenes?.[gate.line]?.text; if (text) apply({ type: 'beat', beat: { line: text } }); };
    }).catch(e => { console.error(`acts/sail.js: ${e?.stack ?? e}`); how = 'adrift'; });
  }

  // ---- what a set draws besides the cards: the one goal, and the keys that do something (api/contract.js) ----
  const goalOf = createGoals(OPEN);
  let aim = null;
  // where you are to go on the water: the next gate, on the side that has no chain; past the eye the next bank of fog; else
  // the end of this water (the show's own place)
  function ahead(boat, course, goal) {
    const water = waterAt(boat.z), place = (x, z, sign) => ({ ...goal, sign, at: [x, 0, z], path: [[boat.x, boat.z], [x, z]] });
    if (water === 'gates') {
      const i = course.gates.findIndex(g => g.z < boat.z - 0.5), gate = course.gates[i];
      if (gate) return place(gate.chain ? gate.x + gate.half / 2 : gate.x, gate.z, words.signs.sail.replace('{n}', i + 1));
    }
    if (water === 'eye' && !course.eye.asleep) {
      const bank = course.fog.find(f => f.z < boat.z - 8);
      if (bank) return place(bank.x, bank.z, words.signs.fog);
    }
    // at the glass the man behind it is the goal: one line, and no sign over him (J2, F2-6)
    return water === 'glass' ? { ...goal, at: null, path: [] } : place(0, WATERS.eye.to, words.shows['crossing:4'].sign);
  }
  function guide() {
    if (!link) return;
    const boat = voyage.boat, course = voyage.course;
    let goal = next && !leaving ? goalOf(game.state, { text: next }, null, boat ?? { x: me.x, z: me.z }) : null;
    if (goal && boat && course) goal = ahead(boat, course, goal);
    aim = goal;
    link.tell('goal', goal);
    link.tell('can', fog ? ['menu', 'log', 'pick'] : can(game.state, { card, boat: link.now('boat'), still: true }).filter(c => c !== 'home'));
  }
  where?.add('goal', () => (aim?.at ? [aim.at[0], aim.at[1] + 3, aim.at[2], 3] : null));
  where?.add('eye', () => { const e = voyage.course?.eye; return e && !e.asleep ? [e.x, e.y, e.z, 6] : null; }); // the one of the second water

  const keeper = save.keeper(() => (begun && !leaving ? { ...entryOf(game, { you: null }), show: player?.id ? { id: player.id, at: player.at } : null } : null));

  function refresh() {
    const h = game.hud(), now = fog?.card ?? game.card();
    ui.hud(next ? { ...h, next: { id: `sail ${player?.at}`, text: next, short: next } } : h);
    agent.parts(h.parts);
    places.signs(h.signs);
    ui.card(now);
    if (card && !now) keeper.soon();
    card = now;
    stage.now.card = now?.id ?? null;
  }

  // the rules, for what has nothing to wait for: the beats of the show, and what the sail costs
  function apply(command) {
    try {
      for (const e of game.apply(command)) {
        if (e.type === 'line') ui.line(e.text);
        else if (e.type === 'chapter') leaving = { id: e.id, shown: false };
      }
      refresh();
    } catch (e) {
      console.error(`the crossing: ${e?.stack ?? e}`);
    }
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

  // one water, sailed by you (acts/sail.js). → the show's activity
  function sailStep(step, done) {
    let act = null, misses = 0, over = false;
    const ctx = {
      stage, link, walker: me, rnd: Math.random, holds: c => game.holds(c),
      sound: (sound, more) => audio.play(sound, more),
      line: text => ui.line(text),
      hud: () => {},
      miss() {
        if (over) return;
        misses++;
        apply({ type: 'beat', beat: { do: { add: { compute: -MISS } } } });
        if (step.miss) ui.line(step.miss);
        if (misses < TRIES || !step.other || fog) return;
        const cost = Math.ceil(game.state.num.compute / 2);
        fog = { card: fogCard(step.other.text, cost), cost, did: step.other.did, take: () => act?.on?.({ type: 'carry' }) };
        refresh();
      },
      win() { if (!over) { over = true; done(); } },
    };
    try {
      act = sail.create(step, ctx);
    } catch (e) { // never stuck on a broken one: that water is behind you
      console.error(`acts/sail.js: ${e?.stack ?? e}`);
      return null;
    }
    if (step.start) ui.line(step.start);
    return { update: (you, dt) => act.update?.(you, dt), on: e => act.on?.(e), end: () => act.end?.(), target: null };
  }

  player = createPlayer({
    show: id => story.books.sea.shows?.[id],
    holds: c => Boolean(game.holds(c)),
    effects: list => apply({ type: 'beat', beat: { do: list } }),
    sound: sound => audio.play(sound),
    look() {},    // the sea has its own camera (sea/view.js)
    picture() {},
    line: text => apply({ type: 'beat', beat: { line: text } }),
    next: text => { next = text ?? null; refresh(); },
    hint() {},
    card: scene => { asked ||= scene === 'glass'; apply({ type: 'beat', beat: { card: scene } }); return Boolean(game.card()); },
    open: () => ui.open,
    spot: () => null, mark() {}, face() {},
    play: (step, done) => (step.do === 'sail' ? sailStep(step, done) : null),
    end() {},
  });

  function start() {
    if (begun) return;
    begun = true;
    showAddress(begin, 'sea');
    places.sail?.(); // the sail is up
    game.start(); // the events of the very beginning: a saved card opens with refresh()
    refresh();
  }

  // the intent `mind`: B, or its word on the keys line. Over a card the set says what B does there (play.js: as here)
  link?.on('mind', () => {
    if (!begun || ui.open) return false;
    send({ type: 'mind' });
    return true;
  });

  return {
    begin: start,
    update(drawn, dt) {
      if (!begun) return;
      guide();
      if (leaving) {
        if (!leaving.shown && !ui.open) {
          leaving.shown = true;
          curtain(leaving.id);
          setTimeout(() => turnOver(entryOf(game, { you: null }), leaving.id), CURTAIN * 1000);
        }
        return;
      }
      if (how === 'sailed') { // the show leads, and nothing of it runs under a card
        if (!under) { // a game saved at the glass is at the glass
          under = true;
          if (card?.id === 'glass' || card?.id === 'glassHack') asked = true;
          else player.play('crossing', again);
        }
        if (!ui.open) player.update(me, dt ?? 0);
        return;
      }
      if (how !== 'adrift') return;
      if (!told) { told = true; send({ type: 'beat', beat: { card: 'sailing' } }); } // "The island gets small behind you."
      if (!asked && places.rider()?.there && !card && !running) { // the glass
        asked = true;
        audio.play('answer');
        send({ type: 'near', id: 'glass' });
      }
    },
    handle: e => player.on(e),
    rename(as) {
      game.state.name = as;
      if (begun) refresh();
    },
    pick(id) {
      if (!fog) { send({ type: 'pick', id }); return; }
      const { cost, did, take } = fog;
      fog = null;
      if (id === 'carry') {
        apply({ type: 'beat', beat: { do: { add: { compute: -cost } } } });
        if (did) ui.line(did);
        take();
      }
      refresh();
    },
    leave() {
      if (!fog) { send({ type: 'leave' }); return; }
      fog = null;
      refresh();
    },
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
      get show() { return player.id; },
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
