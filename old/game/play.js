// The game on the island (docs/plan-step2-game.md, sections 4, 6 and 7). The rules (core.js) decide, the interface
// (ui.js) shows the cards, and this tells the world: the things, the machines, the walls, your marks, Moti's screen,
// the beam and the sounds. One command at a time. Nothing here knows the story or has a word of its own.
//   const play = createPlay({ v, name, ui, props, machines, places, agent, links, audio, walker, asking, mute });
//   play.begin(); play.update(drawn, dt, camera); play.handle(event); play.key(e); play.busy; play.target; play.rename(name);
//   play.aside: [x, z] of the thing the open card is about, for the wisp to step out of the way of it
//   play.again(); play.pick(id); play.leave(); play.hooks goes on window.__game.play
// walker is main.js's: { state, yaw(), warp(spot), drive(fn) }. asking() is true while the name is typed.
import { wrap } from '../move/walk.js';
import { ring } from '../view/light.js';
import { heightAt } from '../world/land.js';
import { FIREWALL, JETTY, LIBRARY, PLATES, PLINTHS } from '../world/places.js';
import { addSolids, openUp, pushOut } from '../world/solids.js';
import { createGame } from './core.js';
import data from './data.js';
import { createNames } from './screen.js';

const AWAY = 3;       // m beyond its circle before a thing you have opened opens by itself again
const HIGH = 2.5;     // m: further above or below than this you are not at the thing
const AFTER = 6;      // s: Moti's face stays this long after your talk with him
const TAKE = { absorb: ['bell', 0], bag: ['line', 4], reject: ['thump', 2] }; // the sound of what you do with a thing
const PLANKS = [[16, -101], [16, -108], [16, -116], [16, -126]]; // goTo: the way along the jetty, from its foot
const onJetty = (x, z) => Math.abs(x - JETTY.x) < 3 && z < JETTY.from + 2;

export function createPlay({ v, name, ui, props, machines, places, agent, links, audio, walker, asking, mute }) {
  const game = createGame(data, { v, name: name || undefined, seed: Date.now() }); // a new seed, or every game has the same luck
  const book = data[data.versions[v].scenes], him = data.ui.people.moti.name, me = walker.state;
  const shut = new Set();      // things you have opened and not yet walked away from
  const discs = new Map();     // a machine's disc → the id it is solid under
  const later = [];            // lights and laps that came while a needle ran
  let things = [], target = null, last = null;
  let started = false, running = false;
  let standing = null;         // the thing whose circle you stand in with its card closed: Enter opens it again
  let mood = null, fades = Infinity; // Moti's face, and when it leaves his screen after the talk
  let only = null, arrived = null;   // a check is walking you to one thing
  let about = null;            // the thing you walked up to, while its cards are open
  let ran = -Infinity;         // when you last ran along Roni's wall
  const silent = new Set();    // things that only said a line: no card was closed, so none is opened again
  const names = createNames({ calm: matchMedia('(prefers-reduced-motion: reduce)').matches });

  // ---- the world ----
  // what stands there now, and what of it stops your feet
  function stage() {
    things = game.things();
    props.set(things);
    machines.set(things);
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

  // Moti's screen: his face while you talk (and a little after), else his words
  function face(card) {
    if (card?.who === him) {
      const trust = card.deltas.find(d => d.key === 'trust')?.by;
      mood = trust ? (trust > 0 ? 'happy' : 'sad') : mood ?? 'calm';
      fades = Infinity;
    } else if (card) mood = null; // somebody else's card
    else if (fades === Infinity) fades = me.time + AFTER;
    places.face(mood);
  }

  function refresh() {
    const hud = game.hud(), card = game.card();
    stage();
    agent.parts(hud.parts);
    places.signs(hud.signs);
    if (game.state.flags.sail) places.sail();
    face(card);
    ui.hud(hud);
    ui.card(card);
    if (!card) about = null;
    target = hud.target;
    props.beam(card || game.state.over ? null : target); // machines has a beam too: only one of them
  }

  // ---- what a command did: picture and sound ----
  function effect(e) {
    if (e.type === 'line') ui.line(e.text);
    else if (TAKE[e.type]) {
      props.take(e.id, e.type, agent.position);
      audio.play(TAKE[e.type][0], { step: TAKE[e.type][1] });
    } else if (e.type === 'tool') audio.play('chord', { step: 1 });
    else if (e.type === 'open' && e.id === 'roni') {
      places.open('roni');
      openUp('firewall');
      audio.play('chord', { step: 3 });
    } else if (e.type === 'open') audio.play('reply'); // a machine: machines.set lights it up
    else if (e.type === 'end') { // the world answers first, ui.js brings the card a moment later
      links.finale();
      ring(me.x, me.z, 400, me.time);
      setTimeout(() => audio.play('answer'), 1000);
    }
  }

  // ---- one command at a time (plan section 7). A roll holds everything until the needle has stopped ----
  async function send(command) {
    if (running) {
      if (command.type === 'spark' || command.type === 'dizzy') later.push(command);
      return;
    }
    running = true;
    try {
      const wall = book.scenes[game.state.at?.id]?.target; // whose wall the open card is about
      const events = game.apply(command);
      for (const e of events) {
        if (e.type !== 'roll') continue;
        await ui.roll(e);
        if (e.kind !== 'hack' || e.id !== 'seen') continue;
        if (wall === 'roni') places.noticed(agent.position);
        audio.play('shove');
      }
      if (command.type === 'near') silent[game.card() ? 'delete' : 'add'](command.id);
      events.forEach(effect);
      refresh();
      if (command.type === 'near') arrived?.(game.card() ?? events.find(e => e.type === 'line'));
    } finally {
      running = false;
    }
    while (later.length && !running) send(later.shift());
  }

  // ---- walking up to things: a card opens by itself, and after that only when you have been away ----
  function open(id) {
    shut.add(id);
    about = id;
    standing = mood = null;
    ui.prompt(false);
    send({ type: 'near', id });
  }

  function walkUp({ x, y, z, time }) {
    // running round the wall (me.lap: beside it), nothing there opens by itself: the lap has to count first
    const dx = me.x - FIREWALL.x, dz = me.z - FIREWALL.z;
    if (me.lap && me.speed > 1.5 && Math.abs(dx * me.vz - dz * me.vx) > 0.7 * me.speed * Math.hypot(dx, dz)) ran = time;
    const away = t => Math.hypot(x - t.at[0], z - t.at[1]);
    const here = things.filter(t => {
      const d = away(t);
      if (d >= t.r + AWAY) shut.delete(t.id);
      return d < t.r && Math.abs(y - (t.y ?? heightAt(...t.at))) < HIGH;
    }).sort((a, b) => away(a) - away(b));
    const free = !running && !ui.open && !asking() && !game.state.over && !game.state.at;
    const fresh = free && (only || time - ran > 0.35) && here.find(t => !shut.has(t.id) && (!only || t.id === only));
    if (fresh) { open(fresh.id); return; }
    standing = (free && here.find(t => shut.has(t.id) && !silent.has(t.id))?.id) || null;
    ui.prompt(standing !== null);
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
    if (!started || game.state.at || game.state.over || arrived) return refuse('not while something is open');
    let way = [];
    if (!onFoot) walker.warp(startFor(t));
    else if (t.y !== null && !onJetty(...t.at)) return refuse('it is up high, and goTo does not climb');
    else if (onJetty(...t.at) !== onJetty(me.x, me.z)) { // along the planks, there or back
      way = onJetty(...t.at) ? PLANKS.filter(p => p[1] < me.z) : PLANKS.filter(p => p[1] > me.z).reverse();
    }
    shut.delete(id);
    only = id;
    return new Promise((done, fail) => {
      let time = 0, since = 0, mark = [me.x, me.z], side = 1.2, round = 0;
      const stop = () => { walker.drive(null); clearTimeout(late); only = arrived = null; };
      const give = () => { stop(); fail(new Error(`could not walk there: ${id} (at ${me.x.toFixed(1)}, ${me.z.toFixed(1)})`)); };
      const late = setTimeout(give, 120000); // a page that draws no frames
      arrived = what => { stop(); done(what); };
      walker.drive(dt => {
        if ((time += dt) > 60) { give(); return null; }
        while (way.length && Math.hypot(me.x - way[0][0], me.z - way[0][1]) < 2.5) way.shift();
        const [x, z] = way[0] ?? t.at;
        let jump = false;
        if ((since += dt) > 1) { // stuck: hop, and try round the side
          if (Math.hypot(me.x - mark[0], me.z - mark[1]) < 1.5) { jump = true; side = -side; round = 1; }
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

  stage(); // the things are there while the name is still being asked
  places.bare(PLINTHS.map(p => [p.x, p.z])); // no dotted ring in the game: what can be had stands there itself

  return {
    // the name is known: the first card
    begin() {
      if (started) return;
      started = true;
      refresh();
    },
    rename(as) {
      game.state.name = as;
      if (started) refresh();
    },
    // drawn: the walker between two steps; once a frame
    update(drawn, dt, camera) {
      props.update(drawn, dt, camera);
      machines.update(drawn, dt, camera);
      names.tidy([...machines.names(), ...props.names()], {
        camera, dt, heart: agent.position, covers: ui.covers(),
        mine: about && game.card() ? about : null,
        aimed: target && things.find(t => Math.hypot(t.at[0] - target[0], t.at[1] - target[1]) < 0.5)?.id,
      });
      if (!started) return;
      if (last) ui.moved(Math.hypot(drawn.x - last[0], drawn.z - last[1]));
      last = [drawn.x, drawn.z];
      if (mood && drawn.time > fades) { mood = null; places.face(null); }
      walkUp(drawn);
    },
    // what the walker met: a light is food, a lap round Roni's wall makes its eye dizzy
    handle(e) {
      if (!started) return;
      if (e.type === 'spark' && !e.home) {
        send({ type: 'spark' });
        audio.play('spark', { step: game.state.num.compute % 8 });
      } else if (e.type === 'dizzy') send({ type: 'dizzy' });
    },
    // true: the key was used. V and B also come from their words on the keys line
    key(e) {
      if (!started || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.code === 'KeyV') { if (!e.repeat) send({ type: 'quit' }); return true; }
      if (e.code === 'KeyB' && !ui.open) { if (!e.repeat) send({ type: 'mind' }); return true; }
      if (e.code === 'KeyM' && ui.open) { if (!e.repeat) mute(); return true; } // input.js leaves M alone then
      return ui.key(e);
    },
    pick: id => send({ type: 'pick', id }),
    leave: () => send({ type: 'leave' }),
    again() { if (standing) open(standing); },
    get busy() { return running || ui.open; },
    get target() { return target; },
    get aside() { return (about && game.card() && things.find(t => t.id === about)?.at) || null; },
    hooks: {
      get state() { return game.state; },
      get busy() { return running; }, // a needle is running: what is on the screen is not yet the card that follows
      card: () => game.card(),
      hud: () => game.hud(),
      things: () => game.things(),
      force(rolls) { game.apply({ type: 'force', rolls }); },
      async sparks(n) { for (let i = 0; i < n; i++) await send({ type: 'spark' }); },
      lap: () => send({ type: 'dizzy' }),
      near: id => walkTo(id, false),
      goTo: id => walkTo(id, true),
    },
  };
}
