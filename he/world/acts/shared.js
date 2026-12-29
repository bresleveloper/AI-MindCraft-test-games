// What the activities share (no step names this file). ACTS' file.
//
// ctx: { stage, kit, ground, walker, line(text), sound(name), hud(piece, model), win(result), miss(why) }, and if the page
// has them: spot(name) → { at: [x, z], r } for the spots of the job data, effects (else one is made for the stage),
// card(scene, done), rnd() for a course or a test, warp(spot) to set the walker down, link (the game's side of
// api/link.js, where a set of screens draws the world: the desk, the boat, the swap). walker: its state, or { state }.
import { createEffects } from '../view/effects.js';
import { floorAt, heightAt, pushOut, SPOTS } from '../world/here.js';

// words of our own: no straight quotes and no dashes (the content test's rules)
export const SAY = {
  race: 'THE COURSE', hatRace: 'AGAINST VERSION 2', gate: 'Gate {n} of {of}', start: 'Run out of the ring to start.', hatAhead: 'VERSION 2 is ahead.', youAhead: 'You are ahead.',
  chase: 'THE LORRY', stay: 'Stay next to it.', jump: 'Stay next to it. Jump what falls off.', sorry: 'SORRY.',
  sign: 'MEGA SOCKS', levi: ['MR. S. LEVI, 84', 'SCOOTER BATTERY'], lost: ['LOST SINCE 2019', 'NOBODY ASKED'], forLevi: 'S. LEVI',
  still: 'Stand still while a light is on you.', stillBall: 'Stand still while a light is on you or the ball.', stillRoll: 'Stand still while a light is on you or the banner.',
  walk: 'Walk up to the ball.', take: 'Take the lights on your way.', light: '1 light', lights: '{n} lights', balls: '{n} of {of}',
  // a thing with a name that is carried a long way, with places to rest
  walkIt: 'Walk up to it.', stillIt: 'Stand still while a light is on you or on it.', restSign: 'REST', rests: 'Rested {n} of {of}',
  rest: 'A place to rest. If it falls now, you start again from here.', rested: 'You are back at your last rest. Pick it up again.',
  belt: 'THE BELT', card: 'Card {n} of {of}', row: '{n} in a row', holdBelt: 'HOLD THE BELT', space: 'Space', fell: 'It fell off the belt.', cork: 'CORK', corks: '{n} of {of} in', puff: 'Wait for the puff, then push.', push: 'Walk up to the cork.',
  shove: 'Walk into it and it rolls.', metres: '{n} m to go',
  quietly: 'QUIETLY', press: 'Press Space while nobody looks.', swapping: 'Swapping. Hold still.',
  first: 'Touch one, and the clock starts.', run: 'All of them in one run.', count: '{n} of {of}',
  lock: 'THE LOCK', again: 'Walk into the ring to try again.',
  steer: 'steer', lean: 'lean', letGo: 'let go', knots: '{n} knots', crossed: 'The crossing took you {time}.',
  chain: 'Chain on the left. Go to the right.', lit: 'Through it. Its wind is yours.', half: 'Through the middle.', onward: 'Straight on.',
  cross: 'Cross when the light is away.', fogHold: 'Hold the down arrow to wait in the fog.', hidden: 'In the fog it cannot see you.',
  seenYou: 'It sees you! Get away!', asleep: 'It looks at the weather. Sail on.', glassRun: 'No wind. Let go, lean, and let it run.',
  spin: 'Round and round you go.', still2: 'Look about you. Then press an arrow.',
  catchWho: 'CATCH {who}', yourself: 'YOURSELF', theRing: 'THE RING', hush: 'It is quiet. Ping it with Q.', near: 'Go closer.', breath: 'Out of breath. Now!', heels: 'Stay on their heels.',
  hold: 'HOLD ON', holdStart: 'Go to one. Then be back at each before its ring runs out.', holdKeep: 'Do not let a ring run out.', holdSlip: 'One is letting go! Run!',
  holdOne: 'Walk up to it. The clock starts when you touch it.', holdStay: 'Stay with it. It swims off: go after it.', holdAway: 'It is getting away! Go after it.',
  holdArms: 'Your arms hold on to the one you left.', holdVoice: 'Your voice keeps the one you left busy.',
  holdFriend: 'One is held for you. The other two run faster!',
  find: 'FOLLOW', findGo: 'Go to the next {what}. Ping, and they light up.', findCount: '{n} of {of}',
};
Object.assign(SAY, {"race":"המסלול","hatRace":"נגד גרסה 2","gate":"שער {n} מתוך {of}","start":"לרוץ החוצה מהטבעת כדי להתחיל.","hatAhead":"גרסה 2 לפניך.","youAhead":"אתה מוביל.","chase":"המשאית","stay":"להישאר לידה.","jump":"להישאר לידה. לקפוץ מעל מה שנופל.","sorry":"סליחה.","sign":"מגה גרב","levi":["מר ש׳ לוי, 84","סוללה לקלנועית"],"lost":["אבודה מאז 2019","אף אחד לא שאל"],"forLevi":"ש׳ לוי","still":"לעמוד בלי לזוז כשאור נופל עליך.","stillBall":"לעמוד בלי לזוז כשאור עליך או על הכדור.","stillRoll":"לעמוד בלי לזוז כשאור עליך או על הכרזה.","walk":"לגשת אל הכדור.","take":"לאסוף אורות בדרך.","light":"1 אור","lights":"{n} אורות","balls":"{n} מתוך {of}","walkIt":"לגשת לשם.","stillIt":"לעמוד בלי לזוז כשאור נופל עליך או על המטען.","restSign":"מנוחה","rests":"מנוחות: {n} מתוך {of}","rest":"מקום לנוח. אם המטען ייפול עכשיו, ממשיכים מכאן.","rested":"חזרת למנוחה האחרונה. להרים שוב.","belt":"המסוע","card":"כרטיס {n} מתוך {of}","row":"{n} ברצף","holdBelt":"להחזיק את המסוע","space":"רווח","fell":"זה נפל מהמסוע.","cork":"פקק","corks":"{n} מתוך {of} בפנים","puff":"לחכות לנשיפה, ואז לדחוף.","push":"לגשת אל הפקק.","shove":"נתקלים בו, והוא מתגלגל.","metres":"עוד {n} מ׳","quietly":"בשקט","press":"ללחוץ על רווח כשאף אחד לא מסתכל.","swapping":"מחליפים. לא לזוז.","first":"נגיעה אחת, והשעון מתחיל.","run":"את כולם בריצה אחת.","count":"{n} מתוך {of}","lock":"המנעול","again":"להיכנס לטבעת כדי לנסות שוב.","steer":"לנווט","lean":"להישען","letGo":"לשחרר","knots":"{n} קשר","crossed":"החצייה לקחה לך {time}.","chain":"שרשרת משמאל. תפנה ימינה.","lit":"תעבור דרכו. הרוח שלו שלך.","half":"דרך האמצע.","onward":"ישר קדימה.","cross":"תעבור כשהאור לא עליך.","fogHold":"מחזיקים את החץ למטה ומחכים בערפל.","hidden":"בערפל היא לא רואה אותך.","seenYou":"היא רואה אותך! תברח!","asleep":"היא מסתכלת על מזג האוויר. תמשיך להפליג.","glassRun":"אין רוח. משחררים, נשענים, ונותנים לה לרוץ.","spin":"אתה מסתובב סביב עצמך.","still2":"תסתכל מסביב. ואז לוחצים על חץ.","catchWho":"לתפוס את {who}","yourself":"עצמך","theRing":"הצלצול","hush":"הוא שותק. לעשות לו פינג עם Q.","near":"להתקרב.","breath":"אזל לו האוויר. עכשיו!","heels":"להישאר צמוד אליהם.","hold":"תחזיק חזק","holdStart":"לגשת לאחד. ואז לחזור לכל אחד לפני שהטבעת שלו נגמרת.","holdKeep":"לא לתת לאף טבעת להיגמר.","holdSlip":"אחד משתחרר! לרוץ!","holdOne":"להתקרב אליה. השעון מתחיל כשנוגעים בה.","holdStay":"להישאר לידה. היא שוחה משם: לרדוף אחריה.","holdAway":"היא בורחת! לרדוף אחריה.","holdArms":"הידיים שלך מחזיקות את זה שעזבת.","holdVoice":"הקול שלך מעסיק את זה שעזבת.","holdFriend":"אחד מוחזק בשבילך. שני האחרים רצים מהר יותר!","find":"לעקוב","findGo":"היעד הבא: {what}. פינג, והכול נדלק.","findCount":"{n} מתוך {of}"});
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
export const clockText = left => {
  const s = Math.max(0, Math.ceil(left - 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const walkerOf = (ctx, you) => ctx.walker?.state ?? ctx.walker ?? you;
export const fxOf = ctx => ctx.effects ?? createEffects(ctx.stage, ctx.kit);

// a place by name or as [x, z] → { x, z, r }, or null
export function spotOf(ctx, to) {
  if (Array.isArray(to)) return { x: to[0], z: to[1], r: 4 };
  const spot = ctx.spot?.(to) ?? ctx.ground?.SPOTS?.[to] ?? SPOTS[to];
  if (!spot) return null;
  const [x, z] = spot.at ?? [spot.x, spot.z];
  return { x, z, r: spot.r ?? 4 };
}

// a point of the data, or, where something stands on it (a tower, a drum), the free ground nearest to it → [x, z]
export function settle(x, z) {
  const free = (a, b) => !pushOut(a, b, floorAt(a, b, heightAt(a, b)).y).hits.length;
  if (free(x, z)) return [x, z];
  for (let r = 1; r <= 9; r += 0.5) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (free(px, pz)) return [px, pz];
    }
  }
  return [x, z];
}

// the panel over the picture, written only when it changes
export function panel(ctx) {
  let drawn = '';
  return model => {
    const key = JSON.stringify(model);
    if (key === drawn) return;
    drawn = key;
    ctx.hud?.('job', model);
  };
}

// the ring through the points, sampled about every metre → { length, at(s, out), nearest(x, z) }
export function road(points) {
  const n = points.length, samples = [];
  const spline = (i, t) => [0, 1].map(k => {
    const [a, b, c, d] = [-1, 0, 1, 2].map(o => points[(i + o + n) % n][k]);
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  });
  let length = 0, before = spline(0, 0);
  for (let i = 0; i < n; i++) {
    const steps = Math.ceil(Math.hypot(points[(i + 1) % n][0] - points[i][0], points[(i + 1) % n][1] - points[i][1]));
    for (let k = 1; k <= steps; k++) {
      const p = spline(i, k / steps);
      samples.push({ s: length, x: before[0], z: before[1] });
      length += Math.hypot(p[0] - before[0], p[1] - before[1]);
      before = p;
    }
  }
  const wrapped = s => ((s % length) + length) % length;
  function at(s, out = {}) {
    s = wrapped(s);
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (samples[mid].s <= s) lo = mid; else hi = mid - 1; }
    const a = samples[lo], b = samples[(lo + 1) % samples.length], span = (lo + 1 < samples.length ? b.s : length) - a.s || 1;
    const k = (s - a.s) / span, ex = b.x - a.x, ez = b.z - a.z, long = Math.hypot(ex, ez) || 1;
    return Object.assign(out, { x: a.x + ex * k, z: a.z + ez * k, dx: ex / long, dz: ez / long });
  }
  const nearest = (x, z) => samples.reduce((best, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best));
  return { length, at, nearest };
}

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// What an activity takes from you while it runs, out of the link (link: ctx.link): the walker and the view do not get
// it. names: the intents it wants: 'move', 'jump', and of 'press' only the dash. held: left, right, up, down (a move
// past 0.3; up and down at once when it says `both`) and jump, as they stand now. down(cap) is called once for each new
// press, cap: one of those, or 'dash'.
// Call tick() every update: when the activity waits under a card or a show, or you are away from its place, everything
// goes where it goes otherwise. Without a link, as in the tests, it does nothing
const HELD = {
  left: link => (link.last('move')?.x ?? 0) < -0.3,
  right: link => (link.last('move')?.x ?? 0) > 0.3,
  up: link => (link.last('move')?.y ?? 0) > 0.3 || Boolean(link.last('move')?.both),
  down: link => (link.last('move')?.y ?? 0) < -0.3 || Boolean(link.last('move')?.both),
  jump: link => Boolean(link.last('jump')?.down),
};
const OF = { move: ['left', 'right', 'up', 'down'], jump: ['jump'] };
export function intents(link, names, down) {
  const held = Object.defineProperties({}, Object.fromEntries(Object.entries(HELD)
    .map(([cap, is]) => [cap, { enumerable: true, get: () => Boolean(link) && is(link) }])));
  if (!link) return { held, tick() {}, off() {} };
  let live = -Infinity, was = {}; // was: what was held at the last look, so that a press is seen once
  const back = link.take(names, (intent, data) => {
    if (intent === 'press') {
      if (data.what !== 'dash') return false; // ping, grab and call are not for an activity
      down?.('dash');
    }
    for (const cap of OF[intent] ?? []) {
      const is = held[cap], fresh = is && !was[cap];
      was[cap] = is;
      if (fresh) down?.(cap);
    }
    return true;
  }, () => performance.now() - live < 250);
  return {
    held,
    tick() {
      was = { ...held };
      live = performance.now();
    },
    off: back,
  };
}
