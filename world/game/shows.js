// The shows (architecture.md, section 9): the beats of a show are a list, and this is a pointer into it. PLAY's file.
// The Sill, the day's end at the bench and the party outside are data for it (data-format.md). A beat may say
//   if  look  picture  layers  line  next  sound  do  card  play  wait (seconds | 'ping' | 'go:<spot>' | 'any')
// All of one beat happens at once. The next one comes when its card is closed or its wait is over. A wait in seconds
// lasts at least as long as the line takes to read, and Space, Enter or a click ends it sooner. A beat with words waits
// while an answer is still being heard, so that a film does not talk over it, but no longer than HELD: Space or a
// click hurries the answer.
//
//   createPlayer(host) → { play(id, from), update(you, dt), on(event), key(e), skip(), stop(), busy, id, at, target }
// from: the beat a save was made in. The show goes on there; of the beats before it only the look and picture come back
// pure: no page, no clock, no engine. The host does what a beat says:
//   show(id) → beats or null     holds(if) → yes?        effects(list)          sound(name)
//   look(name)  picture(id, layers)  line(text)          next(text or null)     hint(text or null)     end(id)
//   card(scene) → a card is open now   open() → a card is open     hearing() → an answer is still being heard · hurry()
//   spot(name) → { x, z, r } or null   mark(spot or null): the light on it      face(spot): turn the player to it
//   play(step, done) → { update(you, dt), on(event), end(), target } (an activity) or null

export const SAY = { skip: 'Space or a click: go on.' };

const BACK = 2.5;   // s: a look at where you are sent, then the view comes back behind you
const HELD = 4.5;   // s: a film waits so long for an answer at the most, then it goes on
const EARLY = 0.5;  // s: a press this soon after a beat began is not for it
const SKIP = /^(?:Space|Enter|NumpadEnter)$/;
export const readingTime = text => Math.min(9, 1.8 + String(text).split(/\s+/).filter(Boolean).length * 0.3);

export function createPlayer(host) {
  let id = null, beats = null, at = -1, turn = 0; // turn: counts the shows, so that one that was replaced stops
  let card = false, held = false, wait = null, act = null, look = 'behind', back = 0; // held: its card waits for another
  let quiet = 0; // s the beat at `at` has waited, with its words, for an answer to be heard: 0, none waits
  let pinged = false; // a ring has been sent off during this show: it is not asked for a second time
  const queue = [];

  const gaze = name => { if (name !== look) { look = name; host.look(name); } };

  function play(name, from = 0) {
    if (beats) { if (name !== id && !queue.includes(name)) queue.push(name); return true; }
    const list = host.show(name);
    if (!list?.length) return false;
    id = name;
    beats = list;
    at = -1;
    pinged = false;
    turn++;
    if (from > 0 && from < list.length) restore(from);
    run();
    return true;
  }

  // the picture as the beats before `from` left it: where you look, and what the Window shows. Nothing else runs again
  function restore(from) {
    let view = null, shown = null;
    for (const beat of beats.slice(0, from)) {
      if (beat.if && !host.holds(beat.if)) continue;
      if (beat.look) view = beat.look;
      if (beat.picture !== undefined) shown = beat;
    }
    if (view) gaze(view);
    if (shown) host.picture(shown.picture, Boolean(shown.layers));
    at = from - 1;
  }

  // from the next beat on, until one of them waits
  function run() {
    const mine = turn;
    while (beats && mine === turn) {
      if (++at >= beats.length) { finish(); return; }
      const beat = beats[at];
      if (beat.if && !host.holds(beat.if)) continue;
      if (beat.line && !beat.card && host.hearing?.()) { quiet = 1e-9; host.hint?.(locked() ? SAY.skip : null); return; }
      if (enter(beat) || mine !== turn) return;
    }
  }

  // one beat begins. → whether it waits for something
  function enter(beat) {
    const mine = turn;
    if (beat.sound) host.sound(beat.sound);
    if (beat.do) host.effects([beat.do].flat()); // one effect or a list, as in the scenes
    if (mine !== turn) return true;
    if (beat.look) gaze(beat.look);
    if (beat.picture !== undefined) host.picture(beat.picture, Boolean(beat.layers));
    if (beat.line) host.line(beat.line);
    if (beat.play) {
      let done = false;
      act = host.play(beat.play, () => { if (done || mine !== turn) return; done = true; endAct(); run(); });
      if (act && !done) { host.next(beat.next ?? beat.play.next ?? null); return true; } // what to do, while it runs
      endAct();
    }
    if (beat.card && host.open()) { held = true; return true; } // a card of somebody else's is read first
    return showCard(beat);
  }

  // → whether the beat waits: for its card, or for what comes after it
  function showCard(beat) {
    if (beat.card && host.card(beat.card)) { card = true; say(beat.next, null); return true; }
    return pause(beat);
  }

  // what the beat waits for, after its card. → whether there is anything
  function pause(beat) {
    const what = beat.wait;
    if (what === undefined || what === null) return false;
    if (typeof what === 'number') wait = { kind: 'time', left: beat.line ? Math.max(what, readingTime(beat.line)) : what, since: 0 };
    else if (what === 'ping' && pinged) return false; // pressed early: done already
    else if (what === 'ping' || what === 'any') wait = { kind: what };
    else if (String(what).startsWith('go:')) {
      const spot = host.spot(String(what).slice(3));
      if (!spot) return false; // no such place: never stuck
      wait = { kind: 'go', spot };
      back = BACK;
      host.face(spot);
      host.mark(spot);
    } else return false;
    say(beat.next, locked() ? SAY.skip : null);
    return true;
  }

  // what is next, and how to go on where the beat only waits
  const say = (next, hint) => { host.next(next ?? null); host.hint?.(hint); };

  // the view is somewhere else and the beat goes on by itself: the feet stand
  const locked = () => Boolean(wait?.kind === 'time' || quiet) && look !== 'behind';

  function met() {
    wait = null;
    host.mark(null);
    say(null, null);
    run();
  }

  function endAct() {
    act?.end?.();
    act = null;
  }

  function finish() {
    const was = id;
    beats = null;
    id = null;
    wait = null;
    card = held = false;
    quiet = 0;
    endAct();
    say(null, null);
    host.mark(null);
    gaze('behind');
    host.end?.(was);
    if (!beats && queue.length) play(queue.shift());
  }

  return {
    play,
    stop() { turn++; queue.length = 0; if (beats) finish(); },
    update(you, dt) {
      if (!beats) return;
      if (held) {
        if (host.open()) return;
        held = false;
        if (!showCard(beats[at])) run();
        return;
      }
      if (card) {
        if (host.open()) return;
        card = false;
        if (!pause(beats[at])) run();
        return;
      }
      if (quiet) {
        if (host.open() || (host.hearing?.() && (quiet += dt) < HELD)) return;
        quiet = 0;
        host.hint?.(null);
        if (!enter(beats[at])) run();
        return;
      }
      if (act) { act.update?.(you, dt); return; }
      if (!wait || host.open()) return;
      if (wait.kind === 'go') {
        if ((back -= dt) <= 0) gaze('behind');
        if (Math.hypot(you.x - wait.spot.x, you.z - wait.spot.z) <= wait.spot.r) met();
      } else if (wait.kind === 'time') {
        wait.since += dt;
        if ((wait.left -= dt) <= 0) met();
      }
    },
    on(event) {
      act?.on?.(event);
      if (event.type === 'ping') pinged = true;
      if (wait?.kind === 'ping' && event.type === 'ping') met();
      else if (wait?.kind === 'any' && (event.type === 'step' || event.type === 'jump')) met();
    },
    // Space or Enter goes on to the next beat (any key does where the beat waits for any). → whether it was for the show
    key(e) {
      if (!beats || card || host.open() || e.repeat) return false;
      if (quiet && locked() && SKIP.test(e.code)) { host.hurry?.(); return true; }
      if (wait?.kind === 'any' && !/^(?:Escape|KeyL|KeyV|KeyM|KeyB|KeyN|KeyH)$/.test(e.code)) { met(); return true; }
      if (!locked() || !SKIP.test(e.code)) return false; // where your feet are free, Space jumps
      if (wait.since >= EARLY) met();
      return true;
    },
    // a click on the world goes on, too
    skip() {
      if (card || host.open()) return;
      if (quiet) host.hurry?.();
      else if (wait?.kind === 'any' || (wait?.kind === 'time' && wait.since >= EARLY)) met();
    },
    get busy() { return locked(); },
    get id() { return id; },
    get at() { return at; },
    get target() { return wait?.kind === 'go' ? wait.spot : act?.target ?? null; },
  };
}

// the world outside (main-out.js loads this for the world 'out'): the party, on the hand that the big island uses too.
// hand.js needs a page and a ground, so it is asked for only here
export async function createShows(g) { // → { begin(), update(dt), busy, key(e), hooks }
  const { createOutside } = await import('./hand.js');
  return createOutside(g);
}
