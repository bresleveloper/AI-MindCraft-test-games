// What the three sides do round you on the big island (plan, M2-4 and M2-5): turf that changes hands, the eyes, thieves
// and sellers that catch you (cast/watch.js), the lights that leave you (move/toys.js rolls them) and, after each hit,
// why. The rules say what a hit costs (hit, snatch); this shows it and says it. PLAY's file.
//   const gangs = createGangs({ hand, hud, you, audio, view, turf, quiet, safe, tell, speaking })
//     quiet() → a card, a show or a job's activity holds you: nobody watches    safe() → [{ x, z, r }]
//     tell(e): what a watcher does, for the places (DRESS turns the eye on its pole)
//     speaking() → a line is up, low in the middle: the radio waits (it would talk over it)
//   gangs.update(dt)   each frame            gangs.on(walkerEvent)        gangs.rule(ruleEvent) → was it ours?
//   gangs.refresh()    after each card       gangs.frozen → you stand     gangs.loose → lights of yours lie about
import * as watching from '../cast/watch.js';
import * as ground from '../isle/map.js';
import * as toys from '../move/toys.js';
import { story } from './data.js';
import { readingTime } from './shows.js';

const BACK = 5;      // s the lights lie there
const STOOD = 2;     // s you stand with none to lose (plan, M2-5); the watcher may say longer
const GRACE = 6;     // s after a hit before anybody can get you again
const SETTLE = 1.5;  // s after a card or a job before anybody looks at you
const EARS = 30;     // m: nearer than this, trouble that has not seen you is heard
const RADIO = [25, 60]; // s: the first line on the radio, then about one a minute
const WARNS = { eye: 'tick', thief: 'giggle', seller: 'jingle' };

export const SAY = {
  gang: { wardens: 'Wardens', strays: 'Strays', socks: 'Socks' },
  why: {
    job: 'Why: you did {job} for the {giver}. The {giver} are against the {gang}.',
    blow: 'Why: you did {job}. It was aimed at the {gang}.',
    other: 'Why: the {gang} remember something that you did.',
  },
  first: { // said when you first come near one that minds you, while there is time to read it
    eye: 'That light on the ground is an eye of the {gang}. Stay out of it.',
    thief: 'A thief of the {gang} hides in that grass. A ping stops it.',
    seller: 'A seller of the {gang}. If a pink ring finds you, run.',
  },
  caught: 'The {gang} got you.',
  badge: 'The eye sees your badge, and looks politely at a wall.',
  clerk: ['“STOP,” says the Warden. “Who said that you may?”', '“STOP,” says the Warden. “Do you have a form for this?”'],
  chase: 'The thief has your lights. Catch it, or ping and it drops them.',
  stood: 'You had no light to lose, so you stand still.',
  turf: {
    job: 'You did {job} for the {by}. Their lines have moved: round the bench they took ground from the {was}.',
    took: 'Round the bench the {by} have taken ground from the {was}.',
  },
};
Object.assign(SAY, {"gang":{"wardens":"הפקחים","strays":"המשוטטים","socks":"מגה גרב"},"why":{"job":"למה: עשית את \"{job}\" בשביל {giver}. {giver} נגד {gang}.","blow":"למה: עשית את \"{job}\". זה כוון נגד {gang}.","other":"למה: {gang} זוכרים משהו שעשית."},"first":{"eye":"האור הזה על הקרקע הוא עין של {gang}. לא להיכנס לתוכו.","thief":"בדשא הזה מתחבא גנב של {gang}. פינג עוצר אותו.","seller":"מוכר של {gang}. אם טבעת ורודה מוצאת אותך, תברח."},"caught":"{gang} תפסו אותך.","badge":"העין רואה את התג שלך, ומסתכלת בנימוס על קיר.","clerk":["\"עצור,\" אומר הפקח. \"מי אמר שמותר לך?\"","\"עצור,\" אומר הפקח. \"יש לך טופס לזה?\""],"chase":"הגנב לקח לך אורות. תתפוס אותו, או תשלח פינג והוא יפיל אותם.","stood":"לא היה לך אור לאבד, אז אתה עומד במקום.","turf":{"job":"עשית את \"{job}\" בשביל {by}. הקווים זזו: מסביב לשולחן העבודה הם לקחו שטח שהיה של {was}.","took":"{by} לקחו מסביב לשולחן העבודה שטח שהיה של {was}."}});

const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const kindOf = e => (e.kind === 'clerk' ? 'eye' : e.kind ?? 'eye');

export function createGangs({ hand, hud, you, audio, view, turf, quiet, safe, tell, speaking = () => false }) {
  const state = () => hand.game.state;
  const words = () => story.ui.troubles ?? {};
  const watch = watching.createWatch?.(state()) ?? null;
  const turns = new Map(), taught = new Set(), marks = new Map(), later = [];
  let rest = SETTLE, grace = 0, stood = 0, loose = null, stolen = null, hitting = null, got = null, wiped = false;
  let holders = null, drawn = '', redrawn = null, justDone = null, turfJob = null, edge = '', spillShown = 0, spoken = 0, radioIn = RADIO[0], radios = 0;

  // one of several lines, in turn and never by chance
  const turn = (key, list) => {
    const all = [list ?? []].flat(), i = turns.get(key) ?? 0;
    turns.set(key, i + 1);
    return all.length ? all[i % all.length] : null;
  };
  const say = (text, kind) => { if (text) later.push({ text, kind }); };
  // what must be read now: before whatever waits, and instead of a warning that is over
  const urgent = (...texts) => {
    later.splice(0, later.length, ...texts.filter(Boolean).map(t => (t.text ? t : { text: t })), ...later.filter(l => l.kind !== 'warn'));
    spoken = 0;
  };
  const name = gang => SAY.gang[gang] ?? gang;
  const once = (key, line, kind) => { if (!taught.has(key)) { taught.add(key); say(line, kind); } };

  // the last thing you did that the side that got you minds (core.js: a job takes one from the side its giver hates)
  function why(by) {
    const jobs = story.books.island.jobs ?? {}, done = Object.keys(state().work?.done ?? {});
    for (let i = done.length - 1; i >= 0; i--) {
      const job = jobs[done[i]];
      if (!job) continue;
      if (job.against === by) return fill(SAY.why.blow, { job: job.title, gang: name(by) });
      if (job.of && story.factions?.[job.of]?.hates === by) return fill(SAY.why.job, { job: job.title, giver: name(job.of), gang: name(by) });
    }
    return fill(SAY.why.other, { gang: name(by) });
  }

  // ---- the lights that lie about (move/toys.js rolls and draws them) ----
  function scatter(n, from) {
    toys.scatter?.(you, n, from);
    loose = { n, left: n, time: BACK };
    spillShown = 0;
    audio.play('spill');
  }
  // they are back, or the time is up
  function over() {
    const { n, left } = loose, blood = words().blood ?? {};
    loose = null;
    hud.piece('spill', null);
    if (left <= 0) { audio.play('back'); say(blood.back); } else {
      audio.play('lost');
      if (left < n / 2) say(blood.some);
    }
  }

  // ---- a hit: what it costs is the rules'; then what you see and hear of it, and why ----
  function hit(e) {
    if (loose || grace > 0) return; // one thing at a time
    const kind = kindOf(e), by = e.by, from = [e.x ?? you.x, e.z ?? you.z], lights = state().num.compute;
    hitting = e;
    got = null;
    wiped = false;
    hand.apply({ type: 'hit', by, kind });
    hitting = null;
    if (wiped) { grace = GRACE; return; } // that was the third red light: CLEARED says it all
    const n = got?.n ?? Math.max(0, lights - state().num.compute);
    grace = GRACE;
    marks.clear();
    audio.play('caught', { voice: by });
    hud.piece('hit', { who: by, at: from });
    const t = words()[kind] ?? {}, walks = kind === 'eye' && String(e.id).includes('clerk'); // a clerk is no eye
    const theirs = walks ? turn('clerk', SAY.clerk) : kind === 'eye' ? turn('stop', t.stop) : kind === 'thief' ? turn('take', t.take) : turn('stick', t.stick);
    // why first, while the lights still lie there (STOP is big on the screen already), then what they say: a thing of
    // yours is named only when one was taken
    const lines = [why(by), theirs && !theirs.includes('{thing}') ? theirs : fill(SAY.caught, { gang: name(by) })];
    if (kind === 'thief') {
      if (n > 0) {
        stolen = { n };
        if (!taught.has('chase')) { taught.add('chase'); lines.push({ text: SAY.chase, kind: 'chase' }); }
      }
    } else if (kind === 'eye') { // a seller's sticker is drawn by the screen
      if (n > 0) scatter(n, from);
      else {
        toys.scatter?.(you, 0, from); // nothing to roll: you stand still
        stood = e.frozen ?? STOOD;
        lines.push(words().blood?.none ?? SAY.stood);
      }
    }
    urgent(...lines);
  }

  // the thief let go, or got away: how to catch it is no news any more
  const unsay = kind => later.splice(0, later.length, ...later.filter(l => l.kind !== kind));

  function seen(e) {
    const kind = kindOf(e), id = e.id ?? `${kind}:${e.by}`;
    const mark = { at: [e.x ?? you.x, e.z ?? you.z], who: e.by, kind };
    if (['notice', 'warn', 'hit', 'gone', 'giveUp'].includes(e.type)) tell?.({ type: e.type === 'hit' ? 'act' : e.type === 'gone' ? 'giveUp' : e.type, post: id });
    switch (e.type) {
      case 'notice':
        marks.set(id, { ...mark, state: 'notice', share: 0 });
        break;
      case 'warn':
        marks.set(id, { ...mark, state: 'warn', share: 0, since: 0 });
        audio.play(WARNS[kind]);
        once(`warn:${kind}`, turn(`warn:${kind}`, words()[kind]?.notice), 'warn');
        break;
      case 'hit': case 'stick':
        hit(e);
        break;
      case 'gone': case 'giveUp':
        if (kind === 'thief' && stolen) { // it got away with them
          stolen = null;
          unsay('chase');
          audio.play('lost');
          say(words().thief?.gone);
        } else if (marks.get(id)?.state === 'warn') {
          audio.play('gone');
          say(turn('gone', words()[kind]?.gone));
        }
        marks.delete(id);
        break;
      case 'greet':
        audio.play('greet', { voice: e.by });
        break;
      case 'badge': // from +2 with the Wardens: its eyes see your badge and look elsewhere
        marks.delete(id);
        audio.play('badge');
        say(words().eye?.badge ?? SAY.badge);
        break;
      case 'drop': case 'caught': // your ping made it let go, or you ran it down (then there is more in it)
        if (!stolen) break;
        stolen = null;
        unsay('chase');
        hand.apply({ type: 'snatch', [e.type === 'drop' ? 'dropped' : 'caught']: true });
        audio.play('back');
        say(words().thief?.[e.type]);
        break;
    }
  }

  // the edge of the picture and your ears: who is on to you, and who is near and has not seen you yet
  function around(dt, busy) {
    for (const m of marks.values()) if (m.state === 'warn') m.share = Math.min(1, (m.since = (m.since ?? 0) + dt) / 1.2);
    const all = watch?.near?.() ?? [...marks.values()];
    const on = all.filter(w => w.state && w.state !== 'calm' && w.state !== 'idle');
    const key = JSON.stringify(on.map(w => [Math.round(w.at[0]), Math.round(w.at[1]), w.who, w.state, Math.round((w.share ?? 0) * 8)]));
    if (key !== edge) {
      edge = key;
      hud.piece('edge', { watch: on.map(({ at, who, state: s, share }) => ({ at, who, state: s, share: share ?? 0 })) });
    }
    for (const kind of ['eye', 'thief', 'seller']) {
      let best = null, d = EARS;
      for (const w of all) {
        if (w.kind !== kind || (w.state && w.state !== 'calm' && w.state !== 'idle')) continue;
        const far = Math.hypot(w.at[0] - you.x, w.at[1] - you.z);
        if (far < d) { best = w; d = far; }
      }
      if (best && !busy && d < 25) once(`see:${kind}`, fill(SAY.first[kind], { gang: name(best.who) }));
      // where it is, left or right of the way you look (yaw 0 is north; more of it turns to the left)
      const side = best ? -Math.sin(Math.atan2(-(best.at[0] - you.x), -(best.at[1] - you.z)) - (view?.yaw ?? 0)) : 0;
      audio.lurk?.(kind, best ? clamp(1 - (d - 5) / (EARS - 5), 0, 1) : 0, side);
    }
  }

  // ---- turf: who holds each of LAND's nine blocks. The rules' word where they use LAND's names, else LAND's own sum ----
  function turfNow() {
    const told = hand.game.hud().turf ?? null, blocks = ground.BLOCKS ?? [];
    if (told && blocks.length && blocks.every(b => b.id in told)) return told;
    if (!ground.turfOf || !blocks.length) return told;
    const held = ground.turfOf(state().num);
    return Object.fromEntries(blocks.map((b, i) => [b.id, held[i]]));
  }
  function redraw(to, did) {
    const before = holders;
    holders = to;
    turf?.set?.(to);
    hud.piece('map', { turf: to });
    if (!before) return;
    const won = new Map(); // by → the side it took a block from
    for (const [id, by] of Object.entries(to)) if (by && before[id] && before[id] !== by) won.set(by, before[id]);
    const job = story.books.island.jobs?.[did];
    for (const [by, was] of won) {
      audio.play('turf', { voice: by });
      say(fill(job?.of === by ? SAY.turf.job : SAY.turf.took, { job: job?.title, by: name(by), was: name(was) })); // never an older job's name
    }
  }

  return {
    get frozen() { return stood > 0; },
    get loose() { return Boolean(loose); },
    get holders() { return holders; },
    get watch() { return watch; },
    say,
    // a jump took you out of it: whoever watched lets go
    reset() { watch?.reset?.(); marks.clear(); },
    refresh() {
      const did = justDone; // the job that has just ended: it is what moved the lines, if they moved
      justDone = null;
      hud.piece('stickers', state().stickers ?? 0);
      const to = turfNow(), key = to ? JSON.stringify(to) : '';
      if (key === drawn) return;
      drawn = key;
      if (!to) return;
      if (!holders) redraw(to); // as it stands when you come: no news
      else { redrawn = to; turfJob = did ?? turfJob; } // it changes when you can see it
    },
    update(dt) {
      const busy = quiet();
      if (stood > 0) stood -= dt;
      if (redrawn && !busy) { redraw(redrawn, turfJob); redrawn = turfJob = null; }
      // one line after the other: a second one would take the first away before it was read (the why most of all)
      if ((spoken -= dt) <= 0 && later.length && !hand.card) {
        const { text } = later.shift();
        hand.say(text);
        spoken = Math.min(3.5, readingTime(text)); // the next is not kept long: no line waits more than a few seconds
      }
      if (loose && !hand.card) {
        loose.time = you.rolling?.time ?? loose.time - dt;
        if (loose.time <= -0.3) over(); // move/toys.js says `gone` first; this is for when it cannot
        else if ((spillShown -= dt) <= 0) { spillShown = 0.1; hud.piece('spill', { ...loose, time: Math.max(0, loose.time) }); }
      }
      if (busy) {
        if (rest < SETTLE) { watch?.reset?.(); marks.clear(); }
        rest = SETTLE;
      } else if (rest > 0) rest -= dt;
      if (grace > 0 && !hand.card) grace -= dt;
      // the radio: the station of whose ground you stand on, now and then Tirza. The rules choose the line, once each.
      // It waits while somebody speaks low in the middle: its sting would talk over them
      if (!busy && !loose && (radioIn -= dt) <= 0 && !later.length && !speaking()) {
        radioIn = RADIO[1];
        hand.apply({ type: 'radio', by: ++radios % 4 === 0 ? 'tirza' : ground.turfAt?.(you.x, you.z, state().num) ?? null });
      }
      if (!watch) return;
      // after a hit it still runs (a thief has to be caught), but `grace` says that nobody may start on you
      if (!busy && rest <= 0) for (const e of watch.step({ you, state: state(), safe: safe(), turf: holders ?? undefined, grace: grace > 0 }, dt) ?? []) seen(e);
      around(dt, busy);
    },
    // the walker's events: a ping turns an eye; a light of yours picked up again
    on(e) {
      watch?.on?.(e);
      if (!loose) return;
      if (e.type === 'snatch') {
        const n = e.n ?? 1;
        loose.left = e.left ?? loose.left - n;
        audio.play('snatch', { step: loose.n - loose.left - 1 });
        hand.apply({ type: 'snatch', n });
        if (loose.left <= 0) over();
        else hud.piece('spill', { ...loose, time: Math.max(0, loose.time) });
      } else if (e.type === 'gone' || e.type === 'lost') over();
    },
    // what the rules say: the lights of a hit, the fee of a sticker, a line on the radio
    rule(e) {
      if (e.type === 'job' && e.now === 'done') justDone = e.id; // and on to isle.js, which rings about what comes next
      if (hitting && (e.type === 'spill' || e.type === 'hit')) { got = { n: e.n ?? 10 }; return true; }
      if (hitting && e.type === 'red') { got ??= { n: 0 }; return false; } // a red light is shown by isle.js
      if (e.type === 'cleared') { // what lay about is gone, and nothing more is to be said of it
        wiped = true;
        later.length = 0;
        if (loose) { loose = null; hud.piece('spill', null); }
        return false;
      }
      if (e.type === 'sticker' || e.type === 'turf') return true; // drawn from the state, in refresh()
      if (e.type === 'fee') {
        once('fee', words().seller?.fee);
        return true;
      }
      if (e.type === 'radio') {
        hud.piece('radio', { who: e.who ?? e.by, text: e.text });
        audio.radio?.(e.who ?? e.by, 6);
        return true;
      }
      return false;
    },
  };
}
