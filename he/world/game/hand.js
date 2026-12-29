// The hand between rules and world that the big island and the world outside share (architecture.md, section 9): the
// cards, walking up to people and things, captions, names over things, the shows, the save and the turn of a chapter.
// It decides nothing: the rules do. What stands on the screen is told over the link (g.link; docs/visual-comm/plan-b.md,
// 3) and a set of screens draws it: the goal, the shut doors and the keys that do something too, and for a set that
// teaches, each key that is new (game/lessons.js: your echo shows it). PLAY's file.
//   createHand(g, hooks) → the parts of a world's `play`, and what isle.js builds on
//   createOutside(g) → the play of the world outside (main-out.js, through shows.js)
// hooks, the ones for the goal: showsOnly (only what a show asks for is a goal) · doing() → { target, left } of a job's
// activity · target() → [x, z] that the game's own lights point at · ownKeys: the world tells the state `can` (keys())
import * as follow from '../move/follow.js';
import { createEffects } from '../view/effects.js';
import { createNames, createTag, hang } from '../view/names.js';
import * as ground from '../world/here.js';
import { can } from './can.js';
import { createGame } from './core.js';
import { story } from './data.js';
import lessonData from './data/lessons.json' with { type: 'json' };
import { createGoals } from './goal.js';
import { echo } from './heard.js';
import { createLessons } from './lessons.js';
import { locks } from './locks.js';
import { crowdOut, RANK } from './mouth.js';
import { addressOf, bookOf, chapterEntry, curtain, entryOf, route, showAddress, startState, turnOver, worldOf } from './route.js';
import { save } from './save.js';
import { createPlayer, readingTime } from './shows.js';
import { createTeller } from './teller.js';
import { heard } from './voice.js';

export const SAY = { said: '{who}: {text}' }; // somebody who talks as you pass by

const { heightAt, LOOK, SPOTS } = ground;
const AWAY = 3;       // m beyond a circle before a thing you have opened opens by itself again
const HIGH = 4;       // m over or under a thing, and you are not at it
const CURTAIN = 2.2;  // s: the picture between two chapters, before the page of the next world
const HEAD = 1.7;     // m over the ground: where the cap or the bubble of somebody hangs
const PHONE = 4;      // m: a telephone is a big one
const FAR = 150;      // m: a goal farther than this is what the big map is for (plan 5.8)
const PUTS = ['at', 'state', 'part', 'law', 'job', 'step', 'level']; // as in play.js: an address that puts you in the story

const beat = b => ({ type: 'beat', beat: b }); // a beat of a show: the rules do its words, its card and what it sets
// how the lines of a command rank on the line you read (mouth.js: RANK): the answer to your own choice first, then what
// the job brought. What is said while a command's events are played ranks as what a job brought, at the most
const BRINGS = { pick: RANK.answer, act: RANK.job, other: RANK.job, drop: RANK.job };
// a line made from this template, whatever stands in its {holes}
export const saidFrom = template => new RegExp(`^${String(template).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\w+\\\}/g, '.+')}$`);

export function createHand(g, hooks = {}) {
  const { begin, stage, state: you, view, words, audio, calm, agent } = g;
  const entry = save.read();
  const from = startState(begin, entry);
  const resumed = Boolean(from && entry?.state === from);
  const game = createGame(story, {
    chapter: begin.chapter, name: g.name() || undefined, state: from ?? undefined, seed: (Date.now() % 2147483646) + 1,
  });
  let chapter = game.state.chapter;
  const world = worldOf(chapter);
  const book = () => story.books[bookOf(chapter)] ?? {};
  // the stage's one (view/effects.js): the island has made it already
  const fx = g.effects?.beam ? g.effects : createEffects(stage, g.kit, { sound: (name, more) => audio.play(name, more) });

  let begun = false, gone = false, current = null, things = [], about = null, standing = null, nextText = null;
  let pending = null;      // the next chapter is another book: its curtain, then its page
  let title = null;        // the next chapter's title waits for its show to end
  let again = resumed ? entry.show ?? null : null; // the show that was running when the page was closed: { id, at }
  let marks = null, looked = 'behind', last = null, worn = null; // worn: how many traits the list had
  const shut = new Set(), silent = new Set(), tags = new Map(), names = createNames({ calm });
  // HEARD (M5): what cards with one button said, not yet told · the card that one stands dimmed on
  const toHear = [];
  let lead = null;
  // news about the ground and about who holds it ranks last (isle.js moments, gangs.js). The gangs are the island's own
  // and isle.js has them there already: by a name in a variable, so that no other world fetches them early (files.mjs)
  const news = [saidFrom(story.ui.moments.block)], GANGS = './gangs.js';
  if (world === 'island') import(GANGS).then(m => news.push(saidFrom(m.SAY.turf.job), saidFrom(m.SAY.turf.took)));
  let rank = RANK.line; // of the lines of the command that is being carried out

  // ---- cards ----
  const hands = {
    pick: id => pick(id),
    leave: () => apply({ type: 'leave' }),
    again: () => { if (standing) { lessons?.did('open'); openThing(standing); } },
    page: what => page(what),
    closed: o => { if (o.shut?.how === 'rule' || o.shut?.how === 'training') agent?.laugh?.(); },
    name: g.name,
    goOn: () => player.skip(),
    seen: () => save.more().endings ?? [],
    // a thing's card is about the thing itself (a set draws its threads from there)
    about: card => (card.kind === 'item' ? `thing:${card.id}` : null),
  };
  // what a set draws is told over the link, and the teller decides when (docs/visual-comm/plan-b.md, 3.5)
  const clock = { now: () => performance.now(), later: (fn, ms) => setTimeout(fn, ms), stop: handle => clearTimeout(handle) };
  const ui = createTeller(g.link, story, hands, clock);

  // ---- what a set marks and counts (play.js does the same on the first island): the goal and its way, the shut doors
  // near you, and the keys that do something ----
  const goalOf = createGoals(ground);
  let aim = null, line = null, step = null; // the state `goal` as told · hud().next and step() as of the last refresh

  // which keys do something now (game/can.js). more: what only the world knows (isle.js: a cable, a call)
  function keys(more = {}) {
    g.link?.tell('can', can(game.state, { card: current, near: g.link.now('near'), film: g.link.now('film'), still: player.busy, ...more }));
  }

  // ---- each key that is new (plan 5.8, "later keys"): for a set that teaches, your echo does it the first time it is
  // needed, and you do it after. Nobody is held, and nothing waits for it ----
  let lessons; // made on the first frame, when the set has said hello; null: no lessons
  const had = {}; // what was there to teach last frame: a key is taught as its moment comes, not as long as it lasts
  const offer = (key, on) => { if (on && !had[key]) lessons?.need(key); had[key] = Boolean(on); };
  let desk = null; // the state `desk` as you left it: a paper done, a belt held
  let black = 0;   // 1 while the glass is black, then down to 0 as it clears (`dark` is told at once and fades for its secs)
  function teach(dt) {
    if (lessons === undefined) {
      const learnt = g.teaches?.() && !PUTS.some(key => begin.query?.has(key)) ? save.learnt() : null;
      lessons = learnt ? createLessons(lessonData, { learnt, act: a => { if (a.do === 'echo') g.echo?.(a.id); } }) : null;
    }
    if (!lessons || !g.link) return;
    offer('ping', aim?.id?.startsWith('show:sill:10'));
    offer('dash', game.state.made?.legs);
    offer('map', world === 'island' && aim?.at && Math.hypot(aim.at[0] - you.x, aim.at[2] - you.z) > FAR);
    const at = g.link.now('desk');
    offer('desk', at);
    offer('belt', at?.holds > 0);
    if (desk && at && at.n !== desk.n) lessons.did('desk');
    if (at?.holding) lessons.did('belt');
    desk = at;
    if (you.hover) lessons.did('hold');
    const map = g.link.last('pause');
    if (map?.on && map.why === 'map') lessons.did('map');
    const dark = g.link.now('dark'); // over a black glass no lesson is read: it waits
    black = dark?.to >= .9 ? 1 : Math.max(0, black - dt / Math.max(dark?.secs ?? 0, .1));
    const still = black || player.busy || ui.paused || current || map?.on;
    for (const e of lessons.step(still ? 0 : dt, { x: you.x, z: you.z, yaw: view.yaw, speed: you.speed })) if (e.type === 'learnt') save.learn([e.key]);
    const aside = at && !/^(desk|belt)$/.test(lessons.lesson?.id); // the desk is played with the arrows: no other lesson over it
    g.link.tell('lesson', black || aside ? null : lessons.lesson ?? null);
  }
  // what the walker did (the walker's events): a lesson that asked for it is done
  function did(e) {
    if (!lessons) return;
    if (e.type === 'jump' || e.type === 'ping' || e.type === 'dash' || e.type === 'call' || (e.type === 'grab' && e.on)) lessons.did(e.type);
    if (e.type === 'jump' && game.state.made?.heart) lessons.need('hold'); // with a heart, Space held floats
  }
  g.link?.take(['look'], (_, data) => {
    if (data?.held && (data.dx || data.dy)) lessons?.did('look');
    return false; // the camera's
  });

  function guide() { // once a frame
    if (!g.link) return;
    const next = game.state.over ? null : nextText ? { text: nextText } : hooks.showsOnly ? null : line;
    aim = goalOf(game.state, next, step && { ...step, ...hooks.doing?.() }, you);
    g.link.tell('goal', aim);
    g.link.tell('locks', locks(game.state, you));
    if (!hooks.ownKeys) keys();
  }

  // ---- what a set finds by name out here (services.js: where) ----
  const thingAt = id => {
    const t = things.find(one => one.id === id), at = t?.at ?? book().spots?.[id]?.at;
    if (!at) return null;
    const up = t?.prop?.startsWith('phone') ? PHONE : t?.who ? HEAD : 1.5;
    return [at[0], (t?.y ?? heightAt(at[0], at[1])) + up, at[1], 0.8];
  };
  // somebody who speaks: the one you walked up to if that is its voice, else the nearest with it. A world may know
  // better where the face is (speakerAt: Moti on the Window, somebody come to you, Version 2 as it runs)
  const personAt = who => {
    const face = hooks.speakerAt?.(who);
    if (face) return face;
    const speaks = t => t.who === who || t.id === who, far = t => Math.hypot(t.at[0] - you.x, t.at[1] - you.z);
    const one = things.find(t => t.id === about && speaks(t)) ?? things.filter(speaks).sort((a, b) => far(a) - far(b))[0];
    return thingAt(one?.id ?? who);
  };
  g.where?.add('thing', thingAt);
  g.where?.add('person', personAt);
  g.where?.add('goal', () => {
    const at = g.teaches?.() ? aim?.at : null; // a set that marks it in the world: where its sign hangs
    if (at) return [at[0], at[1] + 1, at[2], 1];
    const t = !begun ? null : hooks.target ? hooks.target() : player.target ? [player.target.x, player.target.z] : null;
    return t ? [t[0], heightAt(t[0], t[1]) + 1, t[1], 1] : null;
  });
  // what `open` would open here (the state `near`): a set hangs its cap over it, with its name
  function nearOf(id) {
    const t = things.find(one => one.id === id), who = t?.who ?? null;
    return {
      ref: who ? `person:${who}` : `thing:${id}`, name: (who ? story.ui.people[who]?.name : t?.label) ?? '',
      opens: who || t?.guest || t?.echo || t?.prop?.startsWith('phone') ? 'talk' : 'look',
    };
  }

  // the job you are on and can give back (a row of the menu): not one that nothing takes from you
  function givable() {
    const s = game.state, doing = s.work?.doing;
    if (!doing || s.at || s.over || story.books[bookOf(chapter)]?.jobs?.[doing.id]?.must) return null;
    return game.hud().job?.title ?? null;
  }

  // the intents that are the game's own here: what you are (B, or its word on the keys line; over a card that shows it the
  // set says `leave` instead), and the job given back (a row of the menu)
  g.link?.on('mind', () => {
    if (!begun || ui.open) return false;
    lessons?.did('mind');
    apply({ type: 'mind' });
    return true;
  });
  g.link?.on('giveBack', () => {
    if (!begun || !givable()) return false;
    apply({ type: 'drop' });
    return true;
  });

  // ---- the rules, one command at a time; their events become what you see and hear ----
  function apply(command, answered = null) {
    if (gone || pending) return [];
    let events = [];
    const outer = rank;
    rank = BRINGS[command.type] ?? Math.min(outer, RANK.job);
    try {
      let at = game.state.at;
      events = game.apply(command) ?? [];
      // a card with one button is no card (heard.js): the rules go on as if you had pressed it, and it is heard instead.
      // Only what this command has just brought: a card that a save or an earlier command left open stays
      for (let i = 0; i < 3 && game.state.at && game.state.at !== at; i++) {
        const said = echo(game.state.at, game.card(), i ? null : answered);
        if (!said) break;
        toHear.push(said);
        at = game.state.at;
        events.push(...(game.apply({ type: 'pick', id: 'go' }) ?? []));
      }
    } catch (e) {
      console.error(`rules: ${JSON.stringify(command)}: ${e?.stack ?? e}`);
    }
    try {
      happen(events);
    } finally {
      rank = outer;
    }
    return events;
  }

  function happen(events) {
    const shows = [], lines = [], skipped = events.some(e => e.type === 'skip'); // a beat read before says nothing again
    for (const e of events) {
      if (e.type === 'show') shows.push(e.id);
      else if (e.type === 'line') { if (!skipped) lines.push(e.who ? SAY.said.replace('{who}', e.who).replace('{text}', e.text) : e.text); }
      else if (e.type === 'chapter') chapterTo(e.id);
      else if (!hooks.event?.(e)) {
        if (e.type === 'end') audio.play('answer'); // the tick for a thing you had wrong is the set's
      }
    }
    if (lines.length) speak(lines);
    if (events.some(e => e.type === 'absorb')) lessons?.need('mind'); // B shows you what you are
    refresh();
    for (const id of shows) showFrom(id);
  }

  // a show, from where the save had it
  function showFrom(id, at = 0) {
    if (again?.id === id) { at = again.at; again = null; }
    player.play(id, at);
  }

  function refresh() {
    const had = current;
    let model = null;
    try {
      model = game.card();
    } catch (e) {
      console.error(`card: ${e?.stack ?? e}`);
    }
    // what a card with one button said stands dimmed on the card that came after it (model.lead; a set draws it)
    if (model && !model.end && toHear.length) { lead = { at: game.state.at, said: toHear.pop() }; listen(); }
    if (model && lead?.at === game.state.at) model = { ...model, lead: lead.said };
    ui.card(model);
    current = model;
    if (model?.end && !had?.end) keeper.now(); // an ending is written down when it comes, not at the next 30 s
    if (!model) about = null;
    stage.now.card = model?.id ?? null;
    things = game.things();
    lessons?.did('talk', Boolean(model && !model.self && !model.end && model.options.length > 1)); // while you talk, they wait
    const traits = game.hud().traits?.length ?? 0;
    if (worn !== null && traits > worn) lessons?.did('trait'); // your first one: the list can be folded
    worn = traits;
    line = game.hud().next ?? null;
    step = game.step();
    stage.now.about = model && about ? placeOf(about) : null;
    hooks.refreshed?.(model, had);
    // a voice that you made yourself is heard at the photo and under the last card (plan, M3-5)
    if (model && model.id !== had?.id && game.state.voice === 'own' && (model.id === 'outPhoto' || model.end)) {
      setTimeout(() => audio.play('own', { voice: heard(game.state.flags) }), model.end ? 1600 : 500);
    }
    if (had && !model) write();
  }

  function pick(id) {
    if (current?.options?.length > 1) lessons?.did('pick');
    const option = current?.options?.find(o => o.id === id);
    apply({ type: 'pick', id }, option ?? null);
    if (option) hooks.picked?.(option);
  }

  // captions: the first at once, the others behind it (the teller holds two at most, and none for long). While the world holds
  // them back (hooks.hush: HAT's race) the last two wait here, and only so long: the rest goes into the log. What is said
  // aloud (a show's line, the race's own) comes up at once, over them
  let aloud = false, read = 0; // read: s the caption that is up still asks for
  const held = [], HELD = 7000; // ms
  function sayAloud(text) {
    const was = aloud;
    aloud = true;
    try { apply(beat({ line: text })); } finally { aloud = was; }
  }
  // heard while you walk (ui.hear): banner, captions, voice, numbers, the log
  function listen() {
    for (const said of toHear.splice(0)) ui.hear(said);
  }
  function tell(lines, of, loud = false) {
    ui.line(lines.join('\n'), { rank: of, loud });
    read = readingTime(lines.join(' '));
  }
  function speak(lines) {
    const of = lines.every(text => news.some(r => r.test(text))) ? RANK.news : rank;
    if (aloud) { tell(lines, of, true); return; }
    if (toHear.length && !game.state.at) { // what follows an answer is heard with it, or it would talk over it
      if (of !== RANK.news) {
        const said = toHear.at(-1);
        said.lines = [...said.lines, ...lines];
        listen();
        return;
      }
      listen(); // news waits behind the answer, not in it
    }
    if (!hooks.hush?.()) { tell(lines, of); return; }
    held.push(...lines.map(text => ({ text, rank: of, born: performance.now() })));
    for (const l of crowdOut(held)) ui.note(l.text); // news goes first, an answer never
  }

  const open = () => ui.open;

  // ---- where things are ----
  function spot(name) {
    const s = book().spots?.[name];
    if (s) return { x: s.at[0], z: s.at[1], r: s.r ?? 4 };
    const at = SPOTS[name];
    return at ? { x: at.x, z: at.z, r: 4 } : null;
  }
  const placeOf = id => things.find(t => t.id === id)?.at ?? book().spots?.[id]?.at ?? null;

  // turn the player (and the view behind) to a heading: 0 is north
  function turn(heading) {
    you.heading = heading;
    view.yaw = view.free = heading;
  }
  const face = s => turn(Math.atan2(-(s.x - you.x), -(s.z - you.z)));

  function look(name) {
    if (name === 'behind' && LOOK.shots?.[looked]) turn(0); // "you turn round"
    const s = name === 'behind' || name === 'eyes' || LOOK.shots?.[name] ? null : spot(name);
    follow.look(view, s ? [s.x, s.z] : name);
    looked = name;
  }

  // the light on a place that a show sends you to
  let lit = null; // that place
  function mark(s) {
    marks?.forEach(m => m.off());
    marks = null;
    lit = s ?? null;
    if (!s) return;
    for (const t of things) if (Math.hypot(t.at[0] - s.x, t.at[1] - s.z) < s.r + 1) shut.add(t.id); // the show's, not the spot's
    shine();
  }
  // the light and the ring on it step back while a set marks the goal itself (main.js: marked), as in play.js
  function shine() {
    const on = Boolean(lit) && !g.marked?.();
    if (on === Boolean(marks)) return;
    if (!on) { marks.forEach(m => m.off()); marks = null; return; }
    const y = heightAt(lit.x, lit.z);
    marks = [fx.beam({ at: [lit.x, y, lit.z], height: 30, width: 1.4, alpha: 0.5 }), fx.hoop(lit.x, lit.z, lit.r, { colour: '#FFB84D', thick: 0.14 })];
  }

  // how to go on, where a show only waits and holds your feet: the state `film`. The set writes it at the foot of the
  // picture, and sends goOn for a press or a click; films take nothing by themselves
  const hint = text => g.link?.tell('film', text ? { id: player.id, beat: String(player.at), goOn: true, hint: text } : null);

  // ---- the shows ----
  const player = createPlayer({
    show: id => { const list = book().shows?.[id]; return hooks.beats?.(id, list) ?? list; },
    holds: c => Boolean(game.holds(c)),
    effects: list => apply(beat({ do: list })),
    sound: name => audio.play(name),
    look,
    picture: (id, layers) => hooks.picture?.(id, layers),
    line: text => sayAloud(text),
    hearing: () => toHear.length > 0 || ui.telling, // a film waits for an answer to be heard before its next words
    hurry: () => ui.hurry(),
    next: text => { nextText = text ?? null; hooks.next?.(); },
    hint,
    card: scene => { apply(beat({ card: scene })); return Boolean(current); },
    open,
    spot,
    mark,
    face,
    play: (step, done) => hooks.activity?.(step, done) ?? null,
    end: id => { if (title) words.place(...title); title = null; hooks.shown?.(id); },
  });

  // ---- walking up to people and things: a card opens by itself, and after that only when you have been away ----
  function openThing(id) {
    shut.add(id);
    standing = null;
    ui.prompt(false);
    about = id;
    apply({ type: 'near', id });
    if (current) silent.delete(id);
    else silent.add(id); // it only said a line: there is nothing to open again
    hooks.near?.(id);
  }

  function walk() {
    if (open() || player.busy || pending || hooks.walkable?.() === false) { standing = null; ui.prompt(false); return; }
    // a landing of the Long Stair is a line across the whole stair (96 m wide), not a ring round its middle
    const away = t => (t.landing && Math.abs(you.x - t.at[0]) < 47 ? Math.abs(you.z - t.at[1]) : Math.hypot(you.x - t.at[0], you.z - t.at[1]));
    const here = things.filter(t => {
      const d = away(t);
      if (d >= t.r + AWAY) shut.delete(t.id);
      return d < t.r && t.stage !== 'done' && Math.abs(you.y - (t.y ?? heightAt(t.at[0], t.at[1]))) < HIGH;
    }).sort((a, b) => away(a) - away(b));
    const offers = t => hooks.passing?.(t, away(t)); // it does not stop you as you pass: the key asks
    const free = here.filter(t => !hooks.holding?.(t)); // one that is still speaking neither opens nor offers
    const fresh = free.find(t => !shut.has(t.id) && !offers(t));
    if (fresh) { openThing(fresh.id); return; }
    const was = standing;
    standing = free.find(t => !silent.has(t.id) && (shut.has(t.id) || offers(t)))?.id ?? null;
    if (was && !standing) lessons?.need('open'); // you walked away from it: Enter would have opened it
    ui.prompt(standing !== null ? nearOf(standing) : false);
  }

  // ---- names over things ----
  function label(dt) {
    const shown = [];
    for (const t of things) {
      if (!t.label || hooks.unlabelled?.(t)) continue;
      let tag = tags.get(t.id);
      if (!tag) tags.set(t.id, (tag = createTag(t.label, 'thing')));
      tag.say(t.label);
      const high = t.prop?.startsWith('phone') ? 9.5 : 3.2;
      hang(tag, stage, t.at[0], (t.y ?? heightAt(t.at[0], t.at[1])) + high, t.at[1], 1);
      const far = hooks.seenFrom?.(t.id); // a side quest is seen from far off
      if (far && tag.material.opacity < 1 && Math.hypot(you.x - t.at[0], you.z - t.at[1]) < far) {
        tag.material.opacity = 1;
        tag.visible = true;
      }
      shown.push({ id: t.id, sprite: tag });
    }
    for (const [id, tag] of tags) if (!shown.some(one => one.id === id)) { tag.dispose(); tags.delete(id); }
    const sheet = ui.paused && g.link?.last('pause')?.why !== 'map'; // your menu, or what was said, is up
    names.tidy(shown, {
      stage, dt, heart: agent?.position ?? you, covers: ui.covers(), mine: about,
      // not while a show looks somewhere else, and not in the middle of a job's activity: nothing opens there
      hide: sheet || player.busy || hooks.walkable?.() === false,
    });
    if (current) for (const { id, sprite } of shown) if (id !== about) sprite.material.opacity *= 0.4;
  }

  // ---- the save (save.js writes it: after every card, every 30 s, and when the page is hidden) ----
  const entryNow = (where = [you.x, you.y, you.z, you.heading]) => ({
    ...entryOf(game, { you: where && { world, at: where }, lights: hooks.lights?.() ?? null, seen: hooks.seen?.() ?? null }),
    ...hooks.keep?.(), // what the island remembers beside the rules
    show: player.id ? { id: player.id, at: player.at } : null,
  });
  const keeper = save.keeper(() => (begun && !gone && !pending ? entryNow() : null));
  const write = () => keeper.soon();

  const address = id => showAddress(begin, id);

  // the buttons of the end card and of the menu that load a page
  function page(what) {
    if (what === 'back') { // "Back to the Door", for the other ending: the state as the Door's chapter began
      const old = save.read() ?? {}, door = old.starts?.door;
      if (door) save.write({ ...old, chapter: 'door', state: door, arriving: 'door', show: null, you: { world: 'island', at: [0, null, -520, 0] } });
      gone = true;
      route.go(addressOf('door'));
      return;
    }
    if (what === 'wednesday') { // "Wednesday again" (M5): the state as this game's Wednesday began
      const old = save.read() ?? {}, sill = old.starts?.sill;
      if (sill) save.write({ ...old, chapter: 'sill', state: sill, arriving: 'sill', show: null, you: null });
      gone = true;
      route.go(addressOf('sill'));
      return;
    }
    if (what === 'start') keeper.now(); // where you stand now: nothing of the last 30 s is lost by leaving
    gone = true;
    // "Play this game again": from the door this game was begun at, not from the last chapter
    const door = ['day', 'climb', 'sill'].find(id => save.read()?.starts?.[id]) ?? 'day';
    route.go(what === 'replay' ? addressOf(door, { resume: false }) : addressOf(null));
  }

  // ---- the chapters ----
  function announce(id) {
    title = [`chapter:${id}`, chapterEntry(id)?.title ?? ''];
    if (!player.id) { words.place(...title); title = null; }
  }

  function chapterTo(id) {
    if (bookOf(id) !== bookOf(chapter)) { pending = { id, left: CURTAIN, shown: false }; return; }
    chapter = id; // the same book (the big island): this game goes on
    announce(id);
    address(id);
    hooks.chapter?.(id);
  }

  // ---- what main.js asks of a `play` ----
  function start() {
    if (begun) return;
    begun = true;
    if (resumed) {
      hooks.restore?.(entry);
      const at = entry.you?.world === world && entry.you.at;
      if (at && !begin.query.has('at')) g.warp({ x: at[0], y: at[1], z: at[2], heading: at[3] ?? 0 });
    }
    // the Door's chapter with no place saved ("Back to the Door" of a game that jumped): in sight of it, not at the Sill (J2)
    if (chapter === 'door' && world === 'island' && !(resumed && entry.you) && !begin.query.has('at')) g.warp({ x: 0, z: -520, heading: 0 });
    address(chapter);
    announce(chapter);
    hooks.begun?.(resumed);
    happen(game.start());
    if (again && !game.state.over) showFrom(again.id); // one that does not begin with the chapter (the bench's day's end)
    // you stand where you stood: what is round you does not open again by itself (Enter opens it)
    if (resumed) for (const t of things) if (Math.hypot(you.x - t.at[0], you.z - t.at[1]) < t.r + AWAY) shut.add(t.id);
    hooks.started?.(resumed);
    write();
  }

  function update(dt) {
    if (!begun || gone) return;
    player.update(you, dt);
    if (toHear.length && !open()) listen(); // no card came after it
    if (read > 0 && !open()) read -= dt;
    if (held.length && !hooks.hush?.() && !open()) {
      const fresh = [];
      for (const l of held.splice(0)) if (l.rank === RANK.answer || performance.now() - l.born < HELD) fresh.push(l); else ui.note(l.text);
      fresh.sort((a, b) => b.rank - a.rank); // what matters most first
      if (fresh.length) tell(fresh.map(l => l.text), fresh[0].rank);
    }
    if (pending && !open()) {
      if (!pending.shown) { pending.shown = true; curtain(pending.id, { light: pending.id === 'outside' }); }
      if ((pending.left -= dt) <= 0) { gone = true; turnOver({ ...entryNow(null), show: null }, pending.id); return; }
    }
    walk();
    label(dt);
    shine();
    guide();
    teach(dt);
    ui.moved(last ? Math.hypot(you.x - last[0], you.z - last[1]) : 0);
    last = [you.x, you.z];
  }

  return {
    get game() { return game; },
    get chapter() { return chapter; },
    get world() { return world; },
    get begun() { return begun; },
    get pending() { return pending; },
    get nextText() { return nextText; },
    get reading() { return read > 0 || ui.telling || held.length > 0; }, // an answer is still being read
    get card() { return current; },
    get things() { return things; },
    get about() { return about; },
    book, ui, fx, player, apply, refresh, open, spot, placeOf, face, turn, write, keys, did, offer,
    say: text => apply(beat({ line: text })), // a line of the data, with its names filled in
    sayAloud, // one that comes up even while the others are held (HAT's race)
    unshut: id => shut.delete(id),            // it opens by itself when you walk into it
    // words to stand dimmed on the open card (the little one's hail; heard.js's shape)
    leadIn: said => { if (game.state.at) { lead = { at: game.state.at, said }; refresh(); } },
    leapt: () => ui.leapt?.(), // the set counts it, for the walking keys (the moment `did`)
    openThing,
    begin: start,
    update,
    rename(as) { game.state.name = as; if (begun) refresh(); },
    // a card drawn once unseen, so that the first one does not stall the picture
    warm() {
      try {
        const dry = createGame(story, { chapter: 'sill', seed: 1 });
        ui.warm(dry.card());
      } catch (e) {
        console.error(`warm: ${e?.message ?? e}`);
      }
    },
    get busy() { return ui.open || player.busy || Boolean(pending?.shown); },
    get carded() { return Boolean(current && !current.self && !current.end); },
    get aside() { return current && about ? placeOf(about) : null; },
    hooks: {
      get state() { return game.state; },
      get busy() { return false; }, // no needle runs here
      get show() { return player.id; },
      get beat() { return player.at; },
      card: () => current,
      hud: () => game.hud(),
      things: () => game.things(),
      step: () => game.step(),
      apply,
      skip: () => player.skip(),
    },
  };
}

// ---- the world outside (shows.js): the party, on a floor of its own. Nothing of the island's numbers out here. Its goal
// is what the show asks for while it waits (the state `goal`: today's set writes NEXT from it) ----
export function createOutside(g) {
  const hand = createHand(g, { showsOnly: true }); // the party begins by itself: chapters.json, `show`
  return {
    begin: hand.begin,
    update: hand.update,
    handle: e => { hand.did(e); hand.player.on(e); },
    rename: hand.rename,
    warm: hand.warm,
    hurry: () => hand.fx.hurry?.(),
    get busy() { return hand.busy; },
    get carded() { return hand.carded; },
    get aside() { return hand.aside; },
    get mode() { return hand.game.state.over ? 'title' : 'walk'; },
    hooks: hand.hooks,
  };
}
