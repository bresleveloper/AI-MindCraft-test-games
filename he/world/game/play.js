// The game on the island (docs/plan-step2-game.md, sections 4, 6 and 7; docs/plan-step3.md, sections 5, 6 and 9). The
// rules (core.js) decide, the interface (ui.js) shows the cards, and this tells the world: the things, the machines,
// the walls, your marks, Moti's screen, the beam, the lights and the sounds. And it tells the interface where the wisp's
// marks and the thing are on the screen, what your agent says by itself and how far off what is next is. One command at
// a time. Nothing here knows the story or has a word of its own. It plays the books of the expansion (the day and the
// climb), keeps the save, and turns the page to the next chapter; the crossing is game/crossing.js's. It also runs the race
// that the first day begins with (game/first.js; ?first=0: without it), has a card with one button heard instead of shown
// (game/heard.js), and keeps 12 m to yourself after a card.
//   const play = createPlay({ v, name, night, note, keepNote, stage, ui, props, machines, places, agent, sparks, links,
//     audio, walker, asking, mute });      night, note: see core.js. keepNote(line) is called with the line left for the next one
//   play.begin(); play.update(drawn, dt); play.handle(event); play.key(e); play.busy; play.rename(name);
//   play.target: [x, z] of what is next. play.aside: [x, z] of the thing the open card is about, for the wisp to step
//   out of the way of it. play.subject: what the view turns to; play.low: that is lower than 1.5 m. It writes
//   stage.now.card, about and goal. play.held: the island stands still, you have just thought. play.mode: the music
//   play.again(); play.pick(id); play.leave(); await play.home(); play.warm(); play.hooks goes on window.__game.play
// walker is main.js's: { state, yaw(), warp(spot), drive(fn) }. asking() is true while the name is typed.
import { wrap } from '../move/walk.js';
import { ring, trail } from '../view/light.js';
import { FIREWALL, FLOCKS, JETTY, KEYS, LIBRARY, MOTI, PLATES, PLINTHS, RONI, SPARKS, START, TRAIL } from '../world/places.js';
import { addSolids, floorAt, heightAt, openUp, pushOut, way } from '../world/here.js';
import { createGame } from './core.js';
import { createCrossing } from './crossing.js';
import { story } from './data.js';
import { createFirst, TUNE as FIRST } from './first.js';
import { echo } from './heard.js';
import { bookOf, curtain, entryOf, showAddress, startState, turnOver } from './route.js';
import { save } from './save.js';
import { createNames, project } from './screen.js';

const AWAY = 3;       // m beyond its circle before a thing you have opened opens by itself again
const HIGH = 2.5;     // m: further above or below than this you are not at the thing
const AFTER = 6;      // s: Moti's face stays this long after your talk with him
const TAKE = { absorb: ['bell', 0], bag: ['line', 4], reject: ['thump', 2] }; // the sound of what you do with a thing
const onJetty = (x, z) => Math.abs(x - JETTY.x) < 3 && z < JETTY.from + 2;
// your agent says a line by itself
const LATER = 2;      // s after a card has closed
const STILL = 8;      // s of standing still
const APART = 30;     // s: and never sooner than this after the last one
const THOUGHT = 1200; // ms the island stands still while you think; ui.js holds the new line back as long
const NEARER = 8;     // m: another flock of lights takes the beam only when it is this much nearer
const EARSHOT = 45, CLOSE = 10; // m: the phone on the beach is first heard, and is at its loudest
// radius in m of the heart and of the marks round it (view/agent.js), for the lines that point at them
const WHERE = { // the face, or the hackers' tower, not the spot where you stand
  moti: [MOTI.x, MOTI.z], gate: [RONI.x, RONI.z], roni: [RONI.x, RONI.z], roniIn: [RONI.x, RONI.z], desk: [RONI.x, RONI.z],
  friRoni: [RONI.x, RONI.z], friShelf: [12, 170],
};
const MARKS = { heart: 0.7, mind: 0.1, rule: 0.165, tool: 0.16, bag: 0.17 };
const TINT = { bag: '#5FD4FF', absorb: '#FFC46B', reject: '#C9B8FF' }; // the line from a thing to you
const QUIET = ['adrift', 'switchedOff']; // these endings get no fireworks
const LOW = new Set(['vacuum', 'heap']); // machines lower than 1.5 m: while a card is about one, the view comes nearer
const BESIDE = 30;    // m: Tirza speaks and is no farther than this: the card is about her, not about what stands here
const CURTAIN = 2.2;  // s: the picture between two chapters, before the page of the next one
// the line for the next one: the flag that the last card before the end sets → the word that is kept (core.js: note)
export const LINES = { lineFish: 'fish', lineIdk: 'idk', lineStone: 'stone', lineHeart: 'heart' };
// day one begins with a race (plan M5, section 3)
const ENTER = KEYS.findIndex(k => k.label === 'ENTER'), FINISH = [KEYS[ENTER].x, KEYS[ENTER].z];
const RUN = [[START.x, START.z], ...TRAIL, FINISH]; // the way of the other one
const DOWNHILL = [36, 30];                   // where you look as you wake: the trail, and ENTER far below
const JOINS = 1.6, TELLS = 2, ENDS = 5.2;    // s: the second light comes, the other one speaks; after ENTER, Moti's card
const BREATH = 12;                           // m to yourself after a card: nothing opens just because you stand there

export function createPlay(args) {
  const { v, name, night, note, keepNote, stage, ui, props, machines, places, agent, sparks, links, audio, walker, asking, mute } = args;
  const other = args.other ?? null; // the second light of the race (view/agent.js), or null
  // the chapter of this page: boot.js has put it on window.__game before the world is built
  const begin = globalThis.__game?.begin ?? {}, chapter = begin.chapter ?? (v === 3 ? 'climb' : 'day');
  if (chapter === 'sea') return createCrossing(args);
  const entry = save.read(), saved = startState({ ...begin, chapter }, entry), resumed = Boolean(saved && entry?.state === saved);
  // a new seed, or every game has the same luck
  const game = createGame(story, { chapter, name: name || undefined, state: saved ?? undefined, seed: Date.now(), night, note });
  const book = story.books[bookOf(chapter)], him = story.ui.people.moti.name, me = walker.state;
  let leaving = null; // the next chapter: its page comes after the last card
  const keeper = save.keeper(() => (started && !leaving ? entryNow() : null));
  const entryNow = (at = [me.x, me.y, me.z, me.heading]) => ({
    ...entryOf(game, { you: at && { world: 'home', at }, lights: eaten() }), ...(race && !race.over ? { race: true } : {}),
  });
  const eaten = () => Object.entries(me.home ?? {}).filter(([i, back]) => back === Infinity && !race?.its.includes(Number(i))).map(([i]) => Number(i));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.getElementById('game'); // ui.js's: what stands over the world is in it
  const shut = new Set();      // things you have opened and not yet walked away from
  const discs = new Map();     // a machine's disc → the id it is solid under
  const later = [];            // lights and laps that came while a needle ran
  let things = [], last = null;
  let card = null;             // the card as of the last refresh
  let goal = null, fetch = false; // [x, z] of the rules' NEXT, and whether lights are to be caught first
  let target = null, flock = null; // where the beam stands, and the flock of lights it is on
  let mapped = null;               // where the minimap's ring was last put: by point() alone
  let started = false, running = false;
  let standing = null;         // the thing whose circle you stand in with its card closed: Enter opens it again
  let mood = null, fades = Infinity; // Moti's face, and when it leaves his screen after the talk
  let only = null, arrived = null;   // a check is walking you to one thing
  let about = null;            // the thing you walked up to, while its cards are open
  let ran = -Infinity;         // when you last ran along Roni's wall
  let closed = null, stopped = null, spoke = -Infinity; // for your agent: a card has closed, you stand, it spoke
  let until = 0;               // the island stands still until then (ms)
  let lit = false;             // the island has answered an ending with light: Thursday's, when Friday ends
  let newest = null;           // the circle round your wisp that the last choice filled: { part, i, text, card, until }
  const silent = new Set();    // things that only said a line: no card was closed, so none is opened again
  let turned = false;          // Moti has turned his screen to Tirza
  let turnAsked = false;       // you said "Turn round." Not "Call her now.": then "He still has not turned round."
  let race = null;             // the race of the first day, while it runs and for a few seconds after
  let walked = Infinity;       // m since a card was closed (BREATH)
  let dusk = null;             // the walk home after your answer to Moti: what has been heard of it
  const names = createNames({ calm });

  // ---- the world ----
  // what stands there now, and what of it stops your feet
  function furnish() {
    things = game.things();
    props.set(things);
    machines.set(things, game.state.flags);
    for (const d of machines.solids) {
      if (discs.has(d)) continue;
      const id = `machine:${d.id}`; // not 'cloud': that is the cliff
      addSolids([{ ...d, id, cam: d.r > 0.5 }]); // a thin post is no wall to the camera
      discs.set(d, id);
    }
    const stands = new Set(machines.solids.map(d => `machine:${d.id}`));
    for (const id of discs.values()) openUp(id, !stands.has(id));
    // an empty stand is gone, for the eye and for the feet. A name alone (the boat's) is not a thing standing there
    const used = PLINTHS.map(p => things.some(t => (t.item || t.prop) && Math.hypot(t.at[0] - p.x, t.at[1] - p.z) < 1));
    places.stands(used);
    used.forEach((on, i) => openUp(`plinth:${i}`, !on));
  }

  // the light of the hour (plan 2.1): the climb is at dusk, Friday is a morning, and the island's answer is a dawn
  // the first day ends in the night: it falls while you read MIDNIGHT, and the light goes off when you have written
  const nightfall = () => chapter === 'day' && (game.state.read?.midnight ? 'off' : card?.id === 'midnight' ? 'night' : game.state.flags.late && 'dusk');
  const daylight = seconds => stage.mood(game.state.over && lit ? 'dawn' : nightfall() || (v === 3 ? 'dusk' : game.state.flags.friday ? 'morning' : 'gold'), seconds);
  // the lights at home in each meadow, for the map: an eaten one is gone for good, home[i] is Infinity
  const lights = () => FLOCKS.map((_, f) => SPARKS.reduce((n, p, i) => n + (p.flock === f && !(me.home[i] > me.time)), 0));

  // Moti's screen: his face while you talk (and a little after), else his words
  function face(now) {
    if (now?.who === him) {
      const trust = now.deltas.find(d => d.key === 'trust')?.by;
      mood = trust ? (trust > 0 ? 'happy' : 'sad') : mood ?? 'calm';
      fades = Infinity;
    } else if (now) mood = null; // somebody else's card
    else if (fades === Infinity) fades = me.time + AFTER;
    places.face(mood);
  }

  // where NEXT points, for the beam, the minimap's ring and the distance alike: what is next; in the race, ENTER; when
  // you are sent for lights first, the nearest flock that has some
  function point() {
    const finish = race && !race.over ? FINISH : null; // the race: the beam stands on ENTER
    if (fetch && !finish) {
      const full = new Set(SPARKS.filter((p, i) => !(me.home[i] > me.time)).map(p => p.flock)); // an eaten one is gone: home[i] is Infinity
      const away = f => Math.hypot(me.x - FLOCKS[f][0], me.z - FLOCKS[f][1]) - (f === flock ? NEARER : 0);
      flock = [...full].sort((a, b) => away(a) - away(b))[0] ?? null;
    } else flock = null;
    target = finish ?? (flock === null ? goal : FLOCKS[flock]);
    const next = game.state.over ? null : target;
    stage.now.goal = next;
    props.beam(card ? null : next); // machines has a beam too: only one of them
    if (next !== mapped) ui.map?.set({ next: (mapped = next) });
    ui.near(next ? Math.hypot(me.x - next[0], me.z - next[1]) : null);
  }

  // who the open card is about, for the view and your wisp: what you walked up to, but Tirza when she speaks beside it
  // (after the heap). She is not in WHERE: the wisp has to step off her too
  function whom() {
    const her = card?.who === story.ui.people.tirza.name && things.find(t => t.id === 'tirza');
    return her && Math.hypot(me.x - her.at[0], me.z - her.at[1]) < BESIDE ? her.id : about;
  }

  // where what the open card is about stands: the view turns to it
  function subject() {
    if (!card || card.self || card.end) return null;
    if (card.kind === 'intro') return v === 1 ? WHERE.moti : null; // the climb begins with the lit window, straight ahead
    const id = whom();
    return id ? WHERE[id] ?? things.find(t => t.id === id)?.at ?? null : null;
  }

  // while the race runs, NEXT is its rule and the two keys
  function hudNow() {
    const hud = game.hud();
    if (!race) return hud;
    const words = WORDS.first, rule = race.told && !race.over ? { id: 'race', short: words.rule, text: `${words.rule} ${words.keys}`, lights: false, also: null } : null;
    return { ...hud, job: null, next: rule };
  }

  // said: what a command has just brought on cards with one button (game/heard.js), in order: heard, not shown
  function refresh(said = []) {
    const hud = hudNow(), now = game.card();
    furnish();
    props.traces(game.traces());
    trail.tint(hud.tint);
    agent.parts(hud.parts);
    places.signs(hud.signs);
    if (game.state.flags.sail) places.sail();
    face(now);
    ui.hud(hud);
    // the last one stands dimmed on top of the card that follows; the rest, or all of them without a card, are heard
    const lead = now ? said.at(-1) ?? null : null;
    ui.card(lead ? { ...now, lead } : now);
    if (!now) {
      about = null;
      if (card) { closed = me.time; walked = 0; keeper.soon(); }
    }
    for (const s of lead ? said.slice(0, -1) : said) {
      if (ui.hear) ui.hear(s);
      else ui.line([...s.lines, s.why].filter(Boolean).join('\n'));
      closed = null; // your agent does not talk over it
    }
    card = now;
    stage.now.card = now?.id ?? null;
    stage.now.about = subject();
    goal = hud.target;
    fetch = Boolean(hud.next?.lights);
    ui.map?.set({ things, flags: game.state.flags, lights: lights(), help: hud.help ?? null });
    if (turnAsked && !turned) { // "The big screen turns round. It squeaks."
      turned = true;
      places.turn?.(true);
      audio.play('squeak');
    }
    daylight(4);
    point();
  }

  // ---- what your last choice put on you, to be pointed at and named ----
  const worn = () => {
    const s = game.state, at = where => Object.keys(s.items).filter(id => s.items[id] === where);
    return { mind: at('mind'), rule: [...s.rules], tool: [...s.tools], bag: at('bag') };
  };
  // the circle that something new is on (view/agent.js: four for your mind, one for all your rules, two tools and the bag)
  function newCircle(had, now) {
    for (const part of ['mind', 'rule', 'tool', 'bag']) {
      const id = now[part].find(x => !had[part].includes(x));
      if (id === undefined) continue;
      const text = part === 'mind' ? story.items[id].trait : part === 'bag' ? story.items[id].label
        : part === 'tool' ? story.ui.mind.toolNames[id]?.split(':')[0] : Object.values(story.items).find(i => i.rule?.id === id)?.rule.trait;
      const i = part === 'mind' || part === 'tool' ? now[part].length - 1 : 0;
      return text && i < (part === 'mind' ? 4 : 2) ? { part, i, text } : null;
    }
    return null;
  }

  // ---- what a command did: picture and sound ----
  function effect(e) {
    if (e.type === 'line') ui.line(e.text, e.who ? { who: e.who } : undefined);
    else if (TAKE[e.type]) {
      props.take(e.id, e.type, agent.position);
      audio.play(TAKE[e.type][0], { step: TAKE[e.type][1] });
    } else if (e.type === 'tool') audio.play('chord', { step: 1 });
    else if (e.type === 'open' && e.id === 'roni') {
      places.open('roni', e.how);
      openUp('firewall');
      audio.play('chord', { step: 3 });
    } else if (e.type === 'open') audio.play('reply'); // a machine: machines.set lights it up
    else if (e.type === 'end') ending(e.id);
    else if (e.type === 'chapter') leaving = { id: e.id, shown: false };
  }

  // the world answers first, ui.js brings the card a moment later
  function ending(id) {
    const line = id === 'friNote' && Object.keys(LINES).find(flag => game.state.flags[flag]);
    if (line) keepNote?.(LINES[line]);
    if (id === 'adrift') places.leave(10 + 9 * game.state.num.doors); // each open door takes you a little further
    else if (id.startsWith('window')) places.leave(420);
    if (QUIET.includes(id)) { // no light over the island and no answer: one small ring and a low thump
      ring(me.x, me.z, 9, me.time);
      audio.play('thump', { step: 2 });
      return;
    }
    if (!lit) links.finale(); // once: a second call would shut the Window and put the dawn out before they come back
    lit = true;
    ring(me.x, me.z, 400, me.time);
    setTimeout(() => audio.play('answer'), 1000);
  }

  // ---- one command at a time (plan section 7). A roll holds everything until the needle has stopped ----
  async function send(command) {
    if (running) {
      if (command.type === 'spark' || command.type === 'dizzy' || command.type === 'beat') later.push(command);
      return;
    }
    running = true;
    try {
      const wall = book.scenes[game.state.at?.id]?.target; // whose wall the open card is about
      const thinking = command.type === 'pick' && command.id === 'think' && card?.kind === 'scene';
      const could = things.filter(t => t.can).map(t => t.id); // the locks you could try before this
      const had = worn();
      const turns = command.type === 'pick' && game.state.at?.id === 'motiPhone' && command.id.startsWith('turn');
      // what this command picks, while its card is there; and the card before it, to know whether it brings a new one
      const answered = command.type === 'pick' ? answerOf(command.id) : null, was = game.state.at, job = Boolean(game.state.flags.job);
      const events = game.apply(command);
      if (turns && game.state.flags.reunited) turnAsked = true; // the push went through
      let spent = 0; // compute that has left you and has not shown yet
      const pay = () => { if (spent) sparks.pay(spent, agent.position); spent = 0; };
      for (const e of events) {
        if (e.type === 'number' && e.key === 'compute' && e.by < 0) spent -= e.by;
        if (e.type !== 'roll') continue;
        pay(); // what the try itself costs leaves you before the needle runs
        await ui.roll(e, () => ui.hud(game.hud())); // the numbers change as the big word comes
        if (e.kind !== 'hack' || e.id !== 'seen') continue;
        if (wall === 'roni') places.noticed(agent.position);
        machines.seen?.(wall); // "A small red light. Somebody saw that."
        audio.play('shove');
      }
      pay();
      if (command.type === 'near') silent[game.card() ? 'delete' : 'add'](command.id);
      // a card with one button is no card: what it says is heard (plan M5, HEARD)
      // (one may bring another)
      const said = [];
      for (let i = 0, at = was; i < 3 && game.state.at && game.state.at !== at; i++) {
        const next = echo(game.state.at, game.card(), i ? null : answered);
        if (!next) break;
        said.push(next);
        at = game.state.at;
        events.push(...(game.apply({ type: 'pick', id: 'go' }) ?? []));
      }
      // where compute comes from: on the first day it is said when the job is yours, not before the race
      const compute = !job && game.state.flags.job && (game.state.flags.enterFirst || game.state.flags.enterSecond) ? story.chapters.chapters.find(c => c.id === chapter)?.first : null;
      if (compute) said.length ? said.at(-1).lines.push(compute) : events.push({ type: 'line', text: compute });
      for (const e of events) { // the lines that came with it are heard with it, or they would talk over it
        if (said.length && e.type === 'line') said.at(-1).lines.push(e.text);
        else effect(e);
      }
      newest = newCircle(had, worn()) ?? newest;
      refresh(said);
      if (events.some(e => e.type === 'number' && e.key === 'hacking' && e.by > 0)) { // each lock that opened up to you
        for (const t of things) if (t.can && !could.includes(t.id)) machines.flash(t.id);
      }
      if (thinking && !calm) until = performance.now() + THOUGHT;
      if (command.type === 'near') arrived?.(game.card() ?? events.find(e => e.type === 'line'));
    } finally {
      running = false;
    }
    while (later.length && !running) send(later.shift());
  }

  // the option that a pick is about: the card's, with the story's "stay" (such a card is not run past)
  function answerOf(id) {
    const option = card?.options?.find(o => o.id === id);
    const stay = book.scenes[game.state.at?.id]?.options?.find?.(o => o.id === id)?.stay;
    return option ? { ...option, stay: option.stay || stay } : null;
  }

  // ---- day one begins with a race: two of you woke up, and there is one ENTER key (plan M5, section 3) ----
  const WORDS = story.books.day; // the words of the race, of Roni's lap and of the walk home
  // on a fresh first day, and after a page that was closed in the middle of it. ?first=0: the old beginning
  const raceDue = () => chapter === 'day' && Boolean(other) && begin.query?.get('first') !== '0' && !game.state.over
    && !['enterFirst', 'enterSecond', 'fishDone', 'job'].some(f => game.state.flags[f]) && (game.state.at?.kind === 'intro' || (resumed && Boolean(entry.race)));

  // ENTER goes down (view/moti.js gives it its dip; with far it goes as deep as its tray lets it, .29 m), and a ring of
  // light runs through the keys
  function press(size, far = null) {
    places.handle?.({ type: 'key', index: ENTER, hard: true, ...(far ? { far } : {}) });
    ring(...FINISH, size, me.time);
  }
  function startRace() {
    if (game.state.at?.kind === 'intro') game.apply({ type: 'pick', id: 'go' }); // "YOU ARE {NAME}" stays in the data
    const been = save.more(), yaw = Math.atan2(START.x - DOWNHILL[0], START.z - DOWNHILL[1]);
    if (resumed || Math.hypot(me.x - START.x, me.z - START.z) > 8) walker.warp({ x: START.x, z: START.z, heading: yaw });
    else walker.look?.(yaw);
    race = {
      first: createFirst({ path: RUN }), born: me.time, again: Boolean(been.done.length || been.endings.length), // it knows you
      joined: false, told: false, touched: false, its: [], over: null, body: { x: START.x + 2.4, z: START.z, heading: yaw },
    };
    press(3);
    audio.play('enter'); // dull
    ui.line(race.again ? WORDS.first.wakeAgain : WORDS.first.wake);
  }
  function join() {
    race.joined = true;
    other.show(true);
    audio.play('enter');
    audio.play('bell', { step: 1 }); // your waking sound, one step higher
    ring(race.body.x, race.body.z, 3, me.time);
  }
  // whoever is first at a light has it
  function itsLights() {
    const at = race.body;
    SPARKS.forEach((p, i) => {
      if (!p.trail || me.home[i] > me.time || Math.hypot(p.x - at.x, p.z - at.z) > 1.7) return;
      me.home[i] = Infinity;
      race.its.push(i);
      audio.play('spark', { step: (game.state.num.compute % 8) + 1, pan: 0.5 }); // your scale, one step higher, from its side
      ring(p.x, p.z, 1.2, me.time);
    });
  }
  // where it is drawn: to your right as you wake (2.4 m), then 1.2 m right of the path, and on the key at the end
  function drawOther(dt) {
    const o = race.over;
    if (!race.joined || o?.gone) return;
    let x, z, hop = 0;
    if (o) { // the last leap, to the key or down behind you
      const k = Math.min(1, (me.time - o.at) / 0.7);
      [x, z, hop] = [o.from.x + (o.to.x - o.from.x) * k, o.from.z + (o.to.z - o.from.z) * k, 1.6 * Math.sin(Math.PI * k)];
    } else {
      const at = race.first.view;
      const side = (2.4 - 1.2 * Math.min(1, Math.hypot(at.x - START.x, at.z - START.z) / 8)) * Math.min(1, Math.hypot(at.x - FINISH[0], at.z - FINISH[1]) / 6);
      [x, z] = [at.x + Math.cos(at.heading) * side, at.z - Math.sin(at.heading) * side];
    }
    const lift = me.ground ? 0 : Math.max(0, me.y - floorAt(me.x, me.z, me.y).y); // your own height over the ground
    const floor = floorAt(x, z, heightAt(x, z) + 1), was = race.body, step = Math.max(dt, 1e-3);
    const vx = (x - was.x) / step, vz = (z - was.z) / step, speed = Math.min(20, Math.hypot(vx, vz));
    race.body = {
      x, y: floor.y + lift + hop, z, vx, vy: 0, vz, speed, heading: speed > 0.5 ? Math.atan2(-vx, -vz) : was.heading,
      ground: lift + hop < 0.05, depth: 0, surface: floor.kind, hover: false, ride: false,
    };
    other.update(race.body, step);
    other.face();
  }
  // ENTER is touched, or the other one was there first
  function finishRace({ won, t }) {
    const [kx, kz] = FINISH, h = race.first.view.heading;
    const late = !won && (t >= FIRST.late || Math.hypot(me.x - kx, me.z - kz) > 40);
    race.over = {
      at: me.time, won, late, said: false, gone: false, from: { x: race.body.x, z: race.body.z },
      to: won ? { x: kx + 1.6 * Math.sin(h), z: kz + 1.6 * Math.cos(h) } : { x: kx, z: kz }, // behind you, or on the key
    };
    for (const i of race.its) delete me.home[i]; // the lights that it ate come back
    race.its = [];
    press(30, 1);
    audio.play('enter', { bright: true });
    audio.play('chord', { step: 3 });
    mood = 'happy'; // the screen wakes
    fades = Infinity;
    places.face(mood);
    send({ type: 'beat', beat: { do: { set: won ? 'enterFirst' : 'enterSecond' } } });
    keeper.soon();
  }
  function raceStep(dt) {
    const words = WORDS.first;
    if (!race.over) {
      const events = race.first.step(dt, me, race.touched);
      race.touched = false;
      if (!race.joined && (me.time - race.born >= JOINS || race.first.view.going)) join();
      for (const e of events) {
        if (e.type === 'go' && e.early) { // before it had finished
          race.told = true;
          ui.line(words.early, { who: 'other' });
          refresh();
        } else if (e.type === 'line') ui.line(words[e.id]);
        else if (e.type === 'over') finishRace(e);
      }
      if (!race.over && !race.told && me.time - race.born >= TELLS) {
        race.told = true;
        ui.line(race.again ? words.jobAgain : words.job, { who: 'other' });
        refresh();
      }
      if (race.first.view.going && !race.over) itsLights();
    } else {
      const o = race.over, since = me.time - o.at;
      if (since >= 0.5 && !o.said) {
        o.said = true;
        ui.line(words[o.won ? 'won' : o.late ? 'late' : 'lost'], { who: 'other' });
        refresh();
      }
      if (since >= 1.8) other.dim(Math.max(0, 1 - (since - 1.8))); // it goes out like a lamp
      if (since >= 2.8 && !o.gone) { o.gone = true; other.show(false); }
      if (since >= ENDS && !game.state.at && !ui.open && !running) { // the first card of the game
        race = null;
        refresh();
        open('moti');
        return;
      }
    }
    drawOther(dt);
  }

  // ---- Roni's lap (plan M5, section 3): one full lap round her wall ----
  function lapped() {
    const f = game.state.flags, words = WORDS.lap;
    if (!f.lapAsked || f.lapDone || f.dogAsked || f.q3) return send({ type: 'dizzy' }); // her eye, as before
    send({ type: 'beat', beat: { do: words.do } }); // she asked for it, and she has seen enough
    heard(null, words.round);
    heard('roni', words.stop);
    return Promise.resolve();
  }
  // a line that is heard while you walk, after what is being said
  function heard(who, text, why = null) {
    if (ui.hear) ui.hear({ who, said: null, lines: text ? [text] : [], talk: [], deltas: [], why, banner: null });
    else ui.line(text ?? why, who ? { who } : undefined);
  }
  // why two of you woke: on the way to Roni, once
  function onTheWay() {
    const f = game.state.flags;
    if (chapter !== 'day' || !f.job || f.firstWhy || f.gateSeen || !(f.enterFirst || f.enterSecond) || card || ui.open || me.x > 10) return;
    send({ type: 'beat', beat: { do: { set: 'firstWhy' } } });
    heard(null, null, WORDS.first.why);
  }
  // the walk home: after your answer to Moti it is late, and MIDNIGHT waits where you woke up. Three lines on the way,
  // each with its time to be read (ui.line: the next one takes its place; ui.hear would stack them behind MIDNIGHT)
  function walkHome() {
    const s = game.state;
    if (chapter !== 'day' || !s.flags.late || s.read.midnight || s.over) { dusk = null; return; }
    if (card || ui.open || asking() || running || ui.telling) return; // not over a card or a menu, nor over an answer
    const away = Math.hypot(me.x - START.x, me.z - START.z), words = WORDS.home;
    dusk ??= { from: away, next: me.time + 3, said: new Set() };
    if (me.time < dusk.next) return;
    const tell = (id, seconds, who = null) => {
      dusk.said.add(id);
      dusk.next = me.time + seconds;
      ui.line(words[id], who ? { who } : undefined);
    };
    if (!dusk.said.has('lamp')) tell('lamp', 6, 'moti');
    else if (!dusk.said.has('phone') && away < Math.max(5, dusk.from / 2)) tell('phone', 3.5); // half way
    else if (away < 5 && !dusk.said.has('top')) tell('top', 2.5);
    else if (away < 5 && dusk.said.has('top')) send({ type: 'beat', beat: { card: 'midnight' } });
  }

  // ---- out of a card by a key or from the menu, the way "Go on" and Esc go ----
  // "Press B", says what comes of a thing, and a full bag. So on a thing's card, and on a card that only waits for
  // "Go on", B is done with the card and shows what you are
  const readyForB = at => at?.kind === 'item' || (at?.kind === 'result' && !at.then && !at.again);
  async function toB() {
    await send({ type: 'leave' }); // a thing from your bag goes back to B by itself
    if (!game.state.at) await send({ type: 'mind' });
  }
  // "Back to the hill": whatever is open is gone through, so that nothing waits for you up there
  async function home() {
    for (let n = 0; n < 8 && game.state.at && !game.state.over; n++) {
      await send(game.card().leave ? { type: 'leave' } : { type: 'pick', id: 'go' });
    }
  }

  // ---- walking up to things: a card opens by itself, and after that only when you have been away ----
  function open(id) {
    shut.add(id);
    about = id;
    if (id === 'moti') places.turn?.(false); // he has turned to Tirza: he does not talk to you with his back to you
    standing = mood = null;
    ui.prompt(false);
    send({ type: 'near', id });
  }

  function walkUp({ x, y, z, time }) {
    if (race) return ui.prompt(false); // while the race runs no card opens, and no spot either
    // running round the wall (me.lap: beside it), nothing there opens by itself: the lap has to count first
    const dx = me.x - FIREWALL.x, dz = me.z - FIREWALL.z;
    if (me.lap && me.speed > 1.5 && Math.abs(dx * me.vz - dz * me.vx) > 0.7 * me.speed * Math.hypot(dx, dz)) ran = time;
    const away = t => Math.hypot(x - t.at[0], z - t.at[1]);
    const here = things.filter(t => {
      const d = away(t);
      if (d >= t.r + AWAY) shut.delete(t.id);
      // a machine you have decided on is done: nothing happens there any more
      return d < t.r && t.stage !== 'done' && Math.abs(y - (t.y ?? heightAt(...t.at))) < HIGH;
    }).sort((a, b) => away(a) - away(b));
    const free = !running && !ui.open && !asking() && !game.state.over && !game.state.at;
    // BREATHER: after a card, 12 m of walking before the next one comes by itself. The goal of a running step does not wait
    const waits = t => walked < BREATH && !only && game.step()?.to !== t.id;
    const fresh = free && (only || time - ran > 0.35) && here.find(t => !shut.has(t.id) && (!only || t.id === only) && !waits(t));
    if (fresh) { open(fresh.id); return; }
    standing = (free && here.find(t => (shut.has(t.id) || waits(t)) && !silent.has(t.id))?.id) || null;
    ui.prompt(standing !== null);
  }

  // ---- what points at what, on the screen ----
  // where the wisp's marks are, and the line from the thing to the mark that the marked answer would change
  function show() {
    const spot = (at, r) => {
      const p = at && project(at, stage);
      return p ? { x: p.x, y: p.y, r: r * p.per } : null;
    };
    ui.anchors({
      heart: spot(agent.position, MARKS.heart), mind: spot(agent.anchor('mind'), MARKS.mind), rule: spot(agent.anchor('rule'), MARKS.rule),
      tool: spot(agent.anchor('tool'), MARKS.tool), bag: spot(agent.anchor('bag'), MARKS.bag),
    });
    // the new circle: as long as the card that came with it, and a few seconds of walking after that
    if (newest && card) {
      newest.card ??= card.kind + card.id;
      if (newest.card !== card.kind + card.id) newest = null;
    } else if (newest) {
      newest.until ??= me.time + 6;
      if (me.time > newest.until) newest = null;
    }
    const at = newest && spot(agent.anchor(newest.part, newest.i), MARKS[newest.part]);
    ui.found(at ? { at, text: newest.text, tint: TINT[newest.part === 'rule' ? 'reject' : newest.part === 'bag' ? 'bag' : 'absorb'] } : null);
    const o = ui.marked, mark = card?.kind === 'item' ? o?.mark : null;
    const from = mark && spot(game.state.items[card.id] === 'bag' ? agent.anchor('bag') : props.spot(card.id), 0);
    const to = mark && spot(agent.anchor(mark.part, mark.i), MARKS[mark.part]);
    ui.link(from && to ? { from, to, part: mark.part, tint: TINT[o.seal === 'reject' ? 'reject' : mark.part === 'bag' ? 'bag' : 'absorb'] } : null);
    agent.bright(Boolean(mark || newest || card?.self));
  }

  // ---- your agent, by itself: a moment after a card has closed, or when you stand still ----
  // never over a card, a caption or the name question, not after the ending, and not soon after the last one
  function muse({ time, speed, ground }) {
    const busy = ui.open || asking() || game.state.over || game.state.at || race || dusk;
    if (busy || speed > 0.2 || !ground) stopped = null;
    else stopped ??= time;
    const still = stopped !== null && time - stopped >= STILL;
    const after = closed !== null && time - closed >= LATER;
    // nor while the name of a place shows: it has the same spot (words.js)
    const taken = root.querySelector(':scope > .caption:not(.leaving)') || document.getElementById('place').classList.contains('on');
    if (busy || !(still || after) || time - spoke < APART || taken) return;
    const line = game.aside({ still }); // it counts as said
    closed = null;
    if (still) stopped = time;
    if (!line) return;
    spoke = time;
    ui.line(line.text, { aside: line });
    if (line.laugh) agent.laugh();
  }

  // ---- the phone on the beach rings for whoever comes near, but not over a card ----
  // and never again once the man with the stories has her song, or when her light has gone out
  function ringing() {
    const phone = things.find(t => t.prop === 'phone'), { flags, over } = game.state;
    const off = !phone || card || over || flags.ringLost || flags.faked;
    audio.ring(off ? 0 : (EARSHOT - Math.hypot(me.x - phone.at[0], me.z - phone.at[1])) / (EARSHOT - CLOSE));
  }

  // ---- for checks: put yourself near a thing, or walk the whole way with the arrow keys ----
  const from = ([x, z], angle, d) => ({ x: x + Math.sin(angle) * d, z: z + Math.cos(angle) * d });

  // 2 m outside the circle. Off the ground, on the side where there is floor: the middle of the roof or the plate,
  // the land side of the jetty. On the ground, the side you come from, if nothing is in the way there
  function startFor({ at, y, r }) {
    const [x, z] = at, out = r + 2;
    if (y !== null) {
      const plate = PLATES.find(p => Math.abs(p.top - y) < 0.6);
      const floor = Math.hypot(x - LIBRARY.x, z - LIBRARY.z) < LIBRARY.r ? [LIBRARY.x, LIBRARY.z]
        : onJetty(x, z) || !plate ? [x, z + 1] : [plate.x, plate.z];
      const angle = Math.atan2(floor[0] - x, floor[1] - z);
      return { ...from(at, angle, out), y, heading: angle };
    }
    const come = Math.atan2(me.x - x, me.z - z);
    const clear = angle => {
      for (let d = out; d > r - 1; d -= 0.5) {
        const p = from(at, angle, d), h = heightAt(p.x, p.z);
        if (h <= 0 || pushOut(p.x, p.z, h).hits.length) return false;
      }
      return true;
    };
    const angles = Array.from({ length: 16 }, (_, i) => come + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8));
    const angle = angles.find(clear) ?? come;
    return { ...from(at, angle, out), heading: angle };
  }

  // done when its card or caption opens. On the way nothing else opens
  function walkTo(id, onFoot) {
    const t = things.find(x => x.id === id);
    const refuse = why => Promise.reject(new Error(`${why}: ${id}`));
    if (!t) return refuse('no such thing');
    if (t.stage === 'done') return refuse('nothing happens there any more');
    if (!started || game.state.at || game.state.over || arrived) return refuse('not while something is open');
    if (!onFoot) walker.warp(startFor(t));
    else if (t.y !== null && !onJetty(...t.at)) return refuse('it is up high, and goTo does not climb');
    shut.delete(id);
    only = id;
    return new Promise((done, fail) => {
      let time = 0, since = 0, mark = [me.x, me.z], side = 1.2, round = 0, legs = null; // the way, round what stands (world/ways.js)
      const stop = () => { walker.drive(null); clearTimeout(late); only = arrived = null; };
      const give = () => { stop(); fail(new Error(`could not walk there: ${id} (at ${me.x.toFixed(1)}, ${me.z.toFixed(1)})`)); };
      const late = setTimeout(give, 120000); // a page that draws no frames
      arrived = what => { stop(); done(what); };
      walker.drive(dt => {
        if ((time += dt) > 60) { give(); return null; }
        legs ??= t.y === null || onJetty(...t.at) ? way([me.x, me.z], t.at) : [t.at]; // way() knows the ground only: on a roof or a plate the walk is straight
        while (legs.length > 1 && Math.hypot(me.x - legs[0][0], me.z - legs[0][1]) < 1.5) legs.shift();
        const [x, z] = legs[0];
        let jump = false;
        if ((since += dt) > 1) { // stuck: hop, try round the side, and look for the way again
          if (Math.hypot(me.x - mark[0], me.z - mark[1]) < 1.5) { jump = true; side = -side; round = 1; legs = null; }
          mark = [me.x, me.z];
          since = 0;
        }
        const to = Math.atan2(me.x - x, me.z - z) + (round > 0 ? side : 0), yaw = walker.yaw();
        round -= dt;
        // arrow keys give eight ways: take the one just past the line, on the side you are drifting away from
        const drift = me.speed > 1 ? wrap(to - Math.atan2(-me.vx, -me.vz)) : wrap(to - yaw);
        const eighths = wrap(to - yaw) / (Math.PI / 4), k = drift > 0 ? Math.ceil(eighths) : Math.floor(eighths);
        return { up: Math.abs(k) <= 1, down: Math.abs(k) >= 3, left: k > 0 && k < 4, right: k < 0 && k > -4, jump, jumpHeld: true };
      });
    });
  }

  // the chapter is over: its last card is read, then the next one's title, and its page
  function turn() {
    if (leaving.shown || ui.open || running) return;
    leaving.shown = true;
    curtain(leaving.id);
    // without the eaten lights: the next chapter has its own
    setTimeout(() => turnOver(entryOf(game, { you: null }), leaving.id), CURTAIN * 1000);
  }

  // where you were when the page was closed: the spot, the lights you ate and the doors that stand open
  function restore() {
    for (const i of entry.lights ?? []) me.home[i] = Infinity;
    if (game.state.open?.roni) { places.open('roni', game.state.how?.roni); openUp('firewall'); }
    const at = entry.you?.world === 'home' && entry.you.at;
    if (at) walker.warp({ x: at[0], y: at[1], z: at[2], heading: at[3] ?? 0 });
    for (const t of game.things()) if (Math.hypot(me.x - t.at[0], me.z - t.at[1]) < t.r + AWAY) shut.add(t.id); // not again by itself
  }

  furnish(); // the things are there while the name is still being asked
  daylight(0);
  places.bare(PLINTHS.map(p => [p.x, p.z])); // no dotted ring in the game: what can be had stands there itself

  return {
    // the name is known: the first card
    begin() {
      if (started) return;
      started = true;
      if (resumed) restore();
      showAddress(begin, chapter);
      game.start().forEach(effect); // the events of the very beginning
      if (raceDue()) startRace();
      refresh();
      keeper.soon();
    },
    rename(as) {
      game.state.name = as;
      if (started) refresh();
    },
    // drawn: the walker between two steps; once a frame, when the camera is where it will draw from
    update(drawn, dt) {
      props.update(drawn, dt, stage);
      machines.update(drawn, dt, stage, card ? about : null);
      const named = [...machines.names(), ...props.names()], one = whom();
      names.tidy(named, {
        stage, dt, heart: agent.position, covers: ui.covers(),
        hide: Boolean(card?.self) || Boolean(game.state.over) || root.classList.contains('sheeted'), // B, the menu and the log have the screen
        mine: card ? one : null,
        aimed: target && things.find(t => Math.hypot(t.at[0] - target[0], t.at[1] - target[1]) < 0.5)?.id,
      });
      // while a card is open the names in the world stand back, all but the one it is about
      if (card) for (const { id, sprite } of named) if (id !== one) sprite.material.opacity *= 0.45;
      if (!started) return;
      if (leaving) turn();
      const moved = last ? Math.hypot(drawn.x - last[0], drawn.z - last[1]) : 0;
      if (last) ui.moved(moved);
      walked += moved;
      last = [drawn.x, drawn.z];
      if (race) raceStep(dt);
      onTheWay();
      walkHome();
      if (mood && drawn.time > fades) { mood = null; places.face(null); }
      walkUp(drawn);
      point();
      show();
      muse(drawn);
      ringing();
    },
    // what the walker met: a light is food, a lap round Roni's wall makes its eye dizzy, a leap has been learnt
    handle(e) {
      if (!started) return;
      if (e.type === 'spark') ui.map?.set({ lights: lights() }); // at once, also while a needle holds the command
      if (race && !race.over && e.type === 'key' && e.index === ENTER) race.touched = true; // by foot or in a leap
      if (e.type === 'spark' && !e.home) {
        send({ type: 'spark' });
        audio.play('spark', { step: game.state.num.compute % 8 });
      } else if (e.type === 'dizzy') lapped();
      else if (e.type === 'jump') ui.leapt();
    },
    // true: the key was used. B also comes from its word on the keys line
    key(e) {
      if (!started || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.code === 'KeyB' && !ui.open) { if (!e.repeat && !race) send({ type: 'mind' }); return true; }
      if (e.code === 'KeyB' && !running && !ui.armed && !root.classList.contains('sheeted') && readyForB(game.state.at)) {
        if (!e.repeat) toB();
        return true;
      }
      if (e.code === 'KeyM' && ui.open) { if (!e.repeat) mute(); return true; } // input.js leaves M alone then
      return ui.key(e);
    },
    pick: id => send({ type: 'pick', id }),
    leave: () => send({ type: 'leave' }),
    again() { if (standing) open(standing); },
    home,
    // a thing's card, from a game of its own, for the GPU to have drawn one before yours (ui.warm)
    warm() {
      const dry = createGame(story, { chapter, name: name || undefined });
      dry.apply({ type: 'pick', id: 'go' });
      dry.apply({ type: 'near', id: dry.things().find(t => t.item).id });
      ui.warm(dry.card());
    },
    get busy() { return running || ui.open || Boolean(leaving); },
    get target() { return target; },
    get aside() { const id = card && whom(); return (id && !WHERE[id] && things.find(t => t.id === id)?.at) || null; },
    get carded() { return Boolean(card && !card.self && !card.end); },
    get subject() { return subject(); },
    // what it is about is lower than 1.5 m: an item, the vacuum, the heap
    get low() {
      const id = card && whom(), t = id && !WHERE[id] && things.find(x => x.id === id);
      return Boolean(t && (t.item || LOW.has(t.prop)));
    },
    // in the race, a menu, the log or the name field stops everything: the other one does not run while you read
    get held() { return performance.now() < until || Boolean(race && !race.over && (ui.open || asking())); },
    // 'title' until the first card is gone and after the ending, 'contest' while you try a lock, else 'walk'
    get mode() {
      const at = game.state.at;
      if (race && !race.over && race.first.view.going) return 'contest';
      if (!started || game.state.over || at?.kind === 'intro') return 'title';
      return at?.kind === 'hack' || (at?.kind === 'result' && at.again) ? 'contest' : 'walk';
    },
    hooks: {
      get state() { return game.state; },
      get busy() { return running; }, // a needle is running: what is on the screen is not yet the card that follows
      card: () => game.card(),
      hud: () => game.hud(),
      things: () => game.things(),
      target: () => target,
      force(rolls) { game.apply({ type: 'force', rolls }); },
      async sparks(n) { for (let i = 0; i < n; i++) await send({ type: 'spark' }); },
      lap: () => lapped(),
      near: id => walkTo(id, false),
      goTo: id => walkTo(id, true),
      race: () => race && {
        going: race.first.view.going, gap: race.first.gap, at: race.first.view, body: race.body, lights: race.its.length,
        over: race.over && { won: race.over.won, late: race.over.late, gone: race.over.gone },
      },
    },
  };
}
