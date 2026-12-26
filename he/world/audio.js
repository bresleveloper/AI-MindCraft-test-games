// Every effect is synthesised here. Pitches come from one scale, A C D E G, so overlaps stay in key.
// The music is recorded: the tracks in music/, picked by place (music.js). The synth pad stands in when none can play.
// play('call', { voice }) is the phone ringing: each of the three gangs, and whoever speaks for it, has its own tune.
//
// play(name, { step, voice, loud, pan }) → null, or { stop() } for the two that can be cut short (tick, spill).
//   loud: 0 to 1, how far off it is. pan: -1 (left) to 1. step: up the scale, or which of several.
//   Being caught:   tick (the eye's warning, 1.2 s) · giggle (a thief) · jingle (a seller) · caught { voice: gang }
//                   spill (ten lights roll away, then 5 s that run faster) · snatch { step: 0..9 } · back · lost
//                   gone (it looks elsewhere) · badge · greet { voice } · washed · turf { voice }
//   Toys:           bounce · hole · lane · gate { step: 0 one, 1 two, 2 go } · cable
//   Work:           stamp { step: 1 yes, 0 no }
//   Every frame:    lurk(kind, near, pan)  kind 'eye' | 'thief' | 'seller': trouble is heard before it is seen
//                   cable(k) · lane(k)     the hum of a cable near you, the rumble of the lane under you
//   radio(station, seconds)   a station's sting, and the day's track through a small loudspeaker
//   The crossing:   passed { step: 0..6 } through a gate · chain · thock (he types) · vast (you look back) · arrive
//                   boat(speed, wind, fog) · eyeNear(k)     every frame: the water and the wind, the drone of the eye
// soundNow(): the one the page plays through (main.js makes it), for a view that has no hand on it, such as the crossing
import { enter, HELD, MORE, more, pick, shortlist } from './music.js';

const SEMITONES = [0, 3, 5, 7, 10];
// Scale step i counted from A3 (220 Hz): five steps make an octave, negative goes down.
const note = i => 220 * 2 ** (Math.floor(i / 5) + SEMITONES[((i % 5) + 5) % 5] / 12);
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// the line under your feet sounds in the instrument of the place you are near
const VOICES = {
  harp: ({ tone }, s) => {
    tone(note(s), { dur: 0.55, attack: 0.004, peak: 0.08 });
    tone(note(s) * 2, { dur: 0.22, type: 'sine', peak: 0.028 });
    tone(note(s) * 3, { dur: 0.09, type: 'sine', peak: 0.012 });
  },
  blip: ({ tone }, s) => { // Moti's computer
    tone(note(s), { dur: 0.13, attack: 0.002, type: 'square', peak: 0.026 });
    tone(note(s + 5), { at: 0.05, dur: 0.08, type: 'square', peak: 0.012 });
  },
  glass: ({ tone }, s) => { // the library
    for (const [ratio, peak, dur] of [[1, 0.065, 1.2], [2.76, 0.024, 0.7], [5.4, 0.009, 0.35]]) tone(note(s) * ratio, { dur, type: 'sine', peak });
  },
  muted: ({ tone }, s) => tone(note(s), { dur: 0.24, attack: 0.004, peak: 0.09, cut: 700 }), // behind Roni's wall
  deep: ({ tone }, s) => { // the dark web: an octave lower and dull
    tone(note(s - 5), { dur: 0.75, type: 'sawtooth', peak: 0.045, cut: 380 });
    tone(note(s - 5), { dur: 0.75, type: 'sine', peak: 0.06 });
  },
};

// Tirza's ringtone: eight notes of our own, each a step of the scale and a length in beats
const RINGTONE = [[13, 1], [15, 1], [14, 2], [13, 1], [11, 1], [12, 1], [13, 1], [10, 3]];
const BEAT = 0.11, RING_EVERY = 8; // s

// who calls, by the gang he speaks for, and each gang's own tune: you know who is angry before you look
const GANG = { vera: 'wardens', sunny: 'socks', zip: 'strays' };
const CALLS = {
  // the Wardens say everything twice: one exact phrase, a stamp under it, and the same again
  wardens: ({ tone, hiss }) => {
    for (const at of [0, 0.9]) {
      [5, 8, 5].forEach((d, i) => tone(note(d), { at: at + i * 0.17, dur: 0.12, attack: 0.002, type: 'square', peak: 0.035, cut: 2200 }));
      tone(note(-5), { at: at + 0.52, dur: 0.22, attack: 0.004, type: 'sine', peak: 0.16, to: note(-10) });
      hiss({ at: at + 0.52, type: 'lowpass', freq: 900, dur: 0.07, peak: 0.08 });
    }
  },
  // Mega Socks sell: little bells that run up, and up once more at the end of everything
  socks: ({ tone }) => {
    [[0, 0], [0.62, 1]].forEach(([at, up]) => {
      [6, 8, 9, 10, 11].forEach((d, i) => {
        tone(note(d + up), { at: at + i * 0.085, dur: 0.45, attack: 0.002, type: 'sine', peak: 0.055 });
        tone(note(d + up) * 2.76, { at: at + i * 0.085, dur: 0.16, attack: 0.001, type: 'sine', peak: 0.016 });
      });
    });
    tone(note(16), { at: 1.25, dur: 0.9, attack: 0.002, type: 'sine', peak: 0.05 });
  },
  // the Strays are a thousand of the same: fast, two at a time and not quite in tune, over a hum
  strays: ({ tone, hiss }) => {
    for (let k = 0; k < 2; k++) {
      [8, 7, 5, 8, 7, 3].forEach((d, i) => {
        const at = k * 0.72 + i * 0.075;
        tone(note(d + 5), { at, dur: 0.07, attack: 0.002, type: 'sawtooth', peak: 0.026, cut: 3400 });
        tone(note(d + 5) * 1.018, { at: at + 0.035, dur: 0.06, attack: 0.002, type: 'sawtooth', peak: 0.018, cut: 2000 });
      });
      hiss({ at: k * 0.72 + 0.46, type: 'bandpass', freq: 2600, to: 400, q: 5, dur: 0.2, peak: 0.09 });
    }
    tone(note(-10), { dur: 1.5, attack: 0.05, type: 'sawtooth', peak: 0.05, cut: 240 });
  },
};

// One recipe per sound. `tone` is an oscillator, `hiss` filtered noise, `hush` dips the music; `s` is the step.
const RECIPES = {
  line: (kit, s, voice) => (VOICES[voice] ?? VOICES.harp)(kit, s),
  bell: ({ tone }, s) => {
    for (const [ratio, peak, dur] of [[1, 0.16, 1.5], [2.76, 0.08, 1], [5.4, 0.04, 0.6], [8.9, 0.02, 0.3]]) {
      tone(note(5 + s) * ratio, { dur, type: 'sine', peak });
    }
  },
  toll: ({ tone, hush }) => { // the bell over the plates
    hush(1.6);
    for (const [ratio, peak, dur] of [[0.5, 0.09, 4.5], [1, 0.17, 3.8], [2.76, 0.07, 2.2], [5.4, 0.03, 1.1], [8.9, 0.012, 0.5]]) {
      tone(note(3) * ratio, { dur, type: 'sine', peak });
    }
  },
  key: ({ tone }, s) => { // a key of Moti's keyboard
    tone(note(s), { dur: 0.32, attack: 0.002, type: 'sine', peak: 0.1 });
    tone(note(s) * 4, { dur: 0.05, attack: 0.001, type: 'sine', peak: 0.03 });
  },
  reply: ({ tone }) => { // Moti's computer answers
    [7, 9, 12].forEach((d, i) => tone(note(d), { at: i * 0.09, dur: 0.11, type: 'square', peak: 0.028 }));
  },
  thump: ({ tone, hiss }, s) => { // coming down: softer or louder with the fall
    tone(95, { to: 40, dur: 0.55, attack: 0.008, type: 'sine', peak: Math.min(0.24, 0.045 + 0.012 * s) });
    hiss({ type: 'lowpass', freq: 260, dur: 0.3, peak: Math.min(0.09, 0.02 + 0.004 * s) });
  },
  shove: ({ tone, hiss }) => { // the firewall
    hiss({ type: 'bandpass', freq: 3400, to: 700, q: 1.4, dur: 0.55, peak: 0.12 });
    tone(104, { to: 68, dur: 0.3, type: 'sawtooth', peak: 0.06, cut: 500 });
  },
  dizzy: ({ tone }) => {
    [9, 7, 8, 5, 6, 3].forEach((d, i) => tone(note(d), { at: i * 0.14, dur: 0.3, type: 'sine', peak: 0.05, to: note(d) * 0.94 }));
  },
  chord: ({ tone }, s) => { // a place wakes
    [0, 2, 3, 5].forEach((d, i) => tone(note(d + s), { at: i * 0.07, dur: 2.4, attack: 0.04, peak: 0.055 }));
    tone(note(s - 5), { dur: 2.6, attack: 0.1, type: 'sine', peak: 0.07 });
  },
  answer: ({ tone, hush }) => { // the low note from across the sea
    hush(4);
    tone(note(-10), { dur: 6.5, attack: 0.9, type: 'sine', peak: 0.22 });
    tone(note(-7), { at: 0.4, dur: 5.5, attack: 0.9, peak: 0.06, cut: 600 });
    [10, 12, 14].forEach((d, i) => tone(note(d), { at: 2.4 + i * 0.35, dur: 2.6, attack: 0.02, type: 'sine', peak: 0.04 }));
  },
  spark: ({ tone }, s) => { // one more spark in your tail
    tone(note(10 + (s % 6)), { dur: 0.2, attack: 0.002, type: 'sine', peak: 0.04 });
    tone(note(15 + (s % 6)), { at: 0.04, dur: 0.11, type: 'sine', peak: 0.018 });
  },
  squeak: ({ tone }) => { // Moti's screen turns round on its foot
    tone(note(12), { dur: 0.5, attack: 0.03, type: 'triangle', peak: 0.05, to: note(12) * 1.5 });
    tone(note(12) * 1.5, { at: 0.55, dur: 0.6, attack: 0.03, type: 'triangle', peak: 0.045, to: note(12) * 1.1 });
    tone(note(12) * 3, { at: 0.12, dur: 0.3, attack: 0.02, type: 'sine', peak: 0.012, to: note(12) * 3.9 });
  },
  splash: ({ tone, hiss }) => { // somebody comes up out of the water, twice: the second one softer
    for (const [at, k] of [[0, 1], [0.7, 0.7]]) {
      hiss({ at, type: 'bandpass', freq: 2600, to: 500, q: 0.8, dur: 0.5, attack: 0.008, peak: 0.13 * k });
      hiss({ at: at + 0.06, type: 'highpass', freq: 4200, dur: 0.28, peak: 0.035 * k });
      tone(330, { at, to: 90, dur: 0.18, attack: 0.002, type: 'sine', peak: 0.09 * k });
    }
  },
  // the toys of the outer places (isle/view/places): deep water, a slow pool, a warm stone
  deepWater: ({ tone, hiss }) => { // you wade into 2009: a gulp, and a far old computer says hello
    tone(150, { to: 62, dur: 0.45, attack: 0.004, type: 'sine', peak: 0.13 });
    hiss({ type: 'lowpass', freq: 900, to: 200, dur: 0.6, attack: 0.02, peak: 0.08 });
    [[5, 0.34], [7, 0.46], [10, 0.58]].forEach(([d, at]) => tone(note(d), { at, dur: 0.7, attack: 0.01, type: 'triangle', peak: 0.026, cut: 900 }));
  },
  slowPool: ({ tone }, s) => { // one note, and the same note a little late
    for (const [at, k] of [[0, 1], [0.5, 0.55]]) tone(note(s + 7), { at, to: note(s + 2), dur: 0.55, attack: 0.02, type: 'sine', peak: 0.06 * k });
  },
  warmStone: ({ tone }) => { // you sit down on a question
    [0, 2, 4].forEach((d, i) => tone(note(d - 5), { at: i * 0.05, dur: 1.9, attack: 0.25, type: 'triangle', peak: 0.04, cut: 1200 }));
    tone(note(5), { at: 0.6, dur: 1.2, attack: 0.1, type: 'sine', peak: 0.02 });
  },
  chip: ({ tone, hiss }, s) => { // you land on a chip: a small dry click
    hiss({ type: 'highpass', freq: 3200, dur: 0.035, attack: 0.001, peak: 0.07 });
    tone(note(10 + (s % 5)), { dur: 0.14, attack: 0.002, type: 'sine', peak: 0.04 });
  },
  bonk: ({ tone, hiss }) => { // Dusty runs into something: a hollow knock, and a small complaint
    tone(180, { to: 85, dur: 0.18, attack: 0.002, type: 'sine', peak: 0.13 });
    hiss({ type: 'bandpass', freq: 900, dur: 0.05, attack: 0.001, peak: 0.05 });
    tone(note(12), { at: 0.13, dur: 0.07, type: 'square', peak: 0.018, cut: 2200 });
  },
  ringtone: ({ tone }) => { // an old phone: square beeps through a small speaker
    let at = 0;
    for (const [step, long] of RINGTONE) {
      tone(note(step), { at, dur: long * BEAT, type: 'square', peak: 0.03, cut: 2600 });
      at += long * BEAT;
    }
  },
  call: (kit, s, voice) => { // somebody rings you. voice: a gang or whoever speaks for it; anybody else: an old phone
    kit.hush(1.8);
    (CALLS[GANG[voice] ?? voice] ?? RECIPES.ringtone)(kit);
  },

  // ---- the sounds that a voice can be made of (plan, M3-5): the squeak and the old ring are above ----
  rain: ({ hiss, tone }) => { // on a street behind glass
    hiss({ type: 'lowpass', freq: 1800, dur: 1.6, attack: 0.3, peak: 0.07 });
    hiss({ at: 0.1, type: 'highpass', freq: 5000, dur: 1.4, attack: 0.25, peak: 0.02 });
    [0.2, 0.45, 0.52, 0.8, 1.05, 1.3].forEach((at, i) => tone(1800 + (i % 3) * 400, { at, dur: 0.03, attack: 0.001, type: 'sine', peak: 0.016 }));
  },
  printer: ({ tone, hiss }) => { // it prints though nobody asked: two runs of the head
    for (let i = 0; i < 10; i++) {
      const at = i * 0.085 + (i > 4 ? 0.22 : 0);
      hiss({ at, type: 'bandpass', freq: 2400, q: 3, dur: 0.05, attack: 0.002, peak: 0.09 });
      tone(i % 2 ? 196 : 165, { at, dur: 0.06, attack: 0.002, type: 'square', peak: 0.025, cut: 900 });
    }
  },
  doorbell: ({ tone }) => { // the small bell beside the Door
    for (const [ratio, peak, dur] of [[1, 0.09, 1.4], [2.76, 0.035, 0.6]]) tone(note(17) * ratio, { dur, type: 'sine', peak });
  },
  // the voice that you make: two soft syllables, "hel-lo", with what you heard laid into them
  own: (kit, s, voice) => {
    const parts = Array.isArray(voice) && voice.length ? voice : ['rain', 'squeak', 'doorbell'];
    parts.slice(0, 3).forEach((part, i) => RECIPES[part]?.({
      tone: (f, o = {}) => kit.tone(f, { ...o, at: (o.at ?? 0) * 0.6 + i * 0.16, peak: (o.peak ?? 0.1) * 0.45 }),
      hiss: o => kit.hiss({ ...o, at: (o?.at ?? 0) * 0.6 + i * 0.16, peak: (o?.peak ?? 0.1) * 0.45 }),
      hush: () => {},
    }, s));
    kit.tone(note(12), { at: 0.05, dur: 0.24, attack: 0.03, type: 'triangle', peak: 0.1, to: note(13) });
    kit.tone(note(12) * 2, { at: 0.05, dur: 0.2, attack: 0.03, type: 'sine', peak: 0.025, to: note(13) * 2 });
    kit.tone(note(10), { at: 0.34, dur: 0.6, attack: 0.05, type: 'triangle', peak: 0.11, to: note(9) });
    kit.tone(note(10) * 2, { at: 0.34, dur: 0.5, attack: 0.05, type: 'sine', peak: 0.03, to: note(9) * 2 });
  },

  // ---- being caught (bible, section 10) ----
  tick: ({ tone, hiss, hush }) => { // the eye's warning, 1.2 s: ticks that come faster, and something that winds up under them
    hush(1.3, 0.35);
    [0, 0.3, 0.56, 0.78, 0.95, 1.08].forEach((at, i) => {
      tone(note(15 + Math.floor(i / 2)), { at, dur: 0.04, attack: 0.001, type: 'square', peak: 0.022 + 0.005 * i, cut: 5200 });
      hiss({ at, type: 'highpass', freq: 5200, dur: 0.02, attack: 0.001, peak: 0.07 + 0.01 * i });
    });
    tone(note(-5), { dur: 1.2, attack: 1, type: 'sine', peak: 0.09, to: note(2) });
  },
  giggle: ({ tone, hiss }) => { // a thief in the grass: two giggles, the second a little surer
    [[14, 0], [16, 0.08], [13, 0.17], [15, 0.25], [12, 0.34], [16, 0.6], [14, 0.68], [17, 0.77]].forEach(([d, at], i) => {
      tone(note(d), { at, dur: 0.065, attack: 0.004, type: 'square', peak: i < 5 ? 0.055 : 0.07, cut: 3000, to: note(d) * 1.22 });
    });
    hiss({ type: 'highpass', freq: 5000, dur: 0.32, attack: 0.06, peak: 0.05 });
  },
  jingle: ({ tone }) => { // a seller: the five notes of an advert
    [[10, 0], [12, 0.1], [14, 0.2], [12, 0.3], [15, 0.42]].forEach(([d, at]) => {
      tone(note(d), { at, dur: at > 0.4 ? 0.55 : 0.14, attack: 0.002, type: 'sine', peak: 0.085 });
      tone(note(d) * 2.76, { at, dur: 0.08, attack: 0.001, type: 'sine', peak: 0.022 });
    });
  },
  caught: (kit, s, voice) => (CAUGHT[GANG[voice] ?? voice] ?? CAUGHT.wardens)(kit),
  spill: ({ tone, hiss }) => { // ten lights roll away, and then five seconds that run faster
    for (let i = 0; i < 10; i++) {
      const at = i * 0.048 + (i % 3) * 0.012;
      tone(note(16 - i), { at, dur: 0.3, attack: 0.002, type: 'sine', peak: 0.042 });
      tone(note(16 - i) * 2.76, { at, dur: 0.1, attack: 0.001, type: 'sine', peak: 0.009 });
    }
    [0.7, 1.35, 1.95, 2.5, 3, 3.45, 3.85, 4.2, 4.5, 4.75].forEach((at, i) => {
      tone(note(i < 7 ? 0 : 2), { at, dur: 0.09, attack: 0.002, type: 'triangle', peak: 0.045 + 0.004 * i });
      hiss({ at, type: 'bandpass', freq: 1800, q: 6, dur: 0.03, peak: 0.05 + 0.006 * i });
    });
  },
  snatch: ({ tone }, s) => { // one of them is yours again: higher with each
    tone(note(8 + s), { dur: 0.24, attack: 0.002, peak: 0.24 });
    tone(note(13 + s), { at: 0.03, dur: 0.14, type: 'sine', peak: 0.085 });
  },
  back: ({ tone }) => { // all ten
    [10, 12, 14, 15].forEach((d, i) => tone(note(d), { at: i * 0.06, dur: 0.7, attack: 0.003, type: 'sine', peak: 0.05 }));
  },
  lost: ({ tone }) => { // the time ran out
    tone(note(3), { dur: 0.35, type: 'sine', peak: 0.1, to: note(1) });
    tone(note(0), { at: 0.24, dur: 0.6, type: 'sine', peak: 0.1, to: note(-4) });
  },
  gone: ({ tone, hiss }) => { // it looks elsewhere, writes something down, and you breathe out
    [0.05, 0.16, 0.24].forEach((at, i) => hiss({ at, type: 'bandpass', freq: 2800 + 400 * i, q: 2.5, dur: 0.06, peak: 0.05 }));
    tone(note(8), { at: 0.36, dur: 0.3, attack: 0.012, type: 'sine', peak: 0.045 });
    tone(note(5), { at: 0.52, dur: 0.45, attack: 0.012, type: 'sine', peak: 0.045 });
  },
  badge: ({ tone }) => { // it sees your badge, and looks politely at a wall
    tone(note(12), { dur: 0.35, type: 'sine', peak: 0.055 });
    tone(note(15), { at: 0.13, dur: 0.6, type: 'sine', peak: 0.055 });
  },
  greet: (kit, s, voice) => (GREET[GANG[voice] ?? voice] ?? GREET.wardens)(kit),
  washed: ({ tone, hiss }) => { // the port rinses the stickers off
    hiss({ type: 'lowpass', freq: 2600, to: 350, dur: 0.55, attack: 0.03, peak: 0.13 });
    [0, 1, 2].forEach(i => tone(note(14 - 2 * i), { at: 0.3 + i * 0.12, dur: 0.14, type: 'sine', peak: 0.045, to: note(14 - 2 * i) * 0.6 }));
  },
  turf: (kit, s, voice) => { // a block of land changes hands
    kit.tone(90, { to: 45, dur: 0.5, attack: 0.01, type: 'sine', peak: 0.18 });
    (GREET[GANG[voice] ?? voice] ?? GREET.wardens)(kit);
  },

  // ---- the toys of the places ----
  bounce: ({ tone }) => {
    tone(140, { to: 560, dur: 0.2, attack: 0.004, type: 'sine', peak: 0.2 });
    tone(560, { at: 0.17, to: 240, dur: 0.3, type: 'sine', peak: 0.08 });
  },
  hole: ({ tone, hiss }) => { // down here, and up over there
    hiss({ type: 'bandpass', freq: 2600, to: 220, q: 2, dur: 0.32, peak: 0.12 });
    tone(520, { to: 80, dur: 0.3, type: 'sine', peak: 0.12 });
    tone(110, { at: 0.34, to: 520, dur: 0.16, type: 'sine', peak: 0.12 });
    hiss({ at: 0.34, type: 'highpass', freq: 3000, dur: 0.08, peak: 0.05 });
  },
  lane: ({ tone, hiss }) => { // the ground goes for a walk
    hiss({ type: 'bandpass', freq: 240, to: 1500, q: 1, dur: 0.5, attack: 0.06, peak: 0.12 });
    tone(note(-5), { to: note(0), dur: 0.4, attack: 0.05, type: 'triangle', peak: 0.09 });
  },
  gate: ({ tone, hiss }, s) => { // the queue gates, in time: one, two, and. On the third you can go
    if (s < 2) {
      tone(note(5 + s), { dur: 0.11, attack: 0.001, peak: 0.2 });
      hiss({ type: 'bandpass', freq: 2400, q: 3, dur: 0.03, peak: 0.2 });
    } else {
      tone(note(12), { dur: 0.45, attack: 0.002, type: 'sine', peak: 0.17 });
      tone(note(15), { at: 0.02, dur: 0.45, attack: 0.002, type: 'sine', peak: 0.085 });
    }
  },
  cable: ({ tone }) => { // the cable hums, and so do you
    tone(note(-10), { dur: 0.9, attack: 0.05, type: 'sawtooth', peak: 0.07, cut: 600 });
    tone(note(0), { dur: 0.9, attack: 0.08, type: 'sine', peak: 0.05 });
  },
  stamp: ({ tone, hiss }, s) => { // YES or NO, on paper
    tone(s ? 180 : 130, { to: 60, dur: 0.18, attack: 0.002, type: 'sine', peak: 0.34 });
    hiss({ type: 'lowpass', freq: 1400, dur: 0.05, attack: 0.001, peak: 0.24 });
    if (s) tone(note(12), { at: 0.05, dur: 0.2, type: 'sine', peak: 0.04 });
  },

  // ---- the radio: a station says which it is ----
  sting: (kit, s, voice) => {
    kit.hiss({ type: 'bandpass', freq: 1200, to: 2600, q: 4, dur: 0.12, peak: 0.05 });
    (STINGS[GANG[voice] ?? voice] ?? RECIPES.ringtone)(kit);
  },
  // ---- heard before it is seen (lurk) ----
  whirr: ({ tone, hiss }) => { // an eye turns
    tone(70, { to: 108, dur: 0.24, attack: 0.05, type: 'sawtooth', peak: 0.06, cut: 520 });
    hiss({ at: 0.24, type: 'highpass', freq: 3500, dur: 0.02, attack: 0.001, peak: 0.06 });
  },
  rustle: ({ hiss }) => { // something runs through the grass
    [0, 0.09, 0.2].forEach((at, i) => hiss({ at, type: 'highpass', freq: 4200 + 600 * i, dur: 0.08 + 0.02 * i, attack: 0.02, peak: 0.055 }));
  },
};

// what getting you sounds like, by the gang that got you
Object.assign(RECIPES, {
  // ---- the crossing ----
  passed: ({ tone, hiss }, s) => { // through a gate: higher each time; the seventh rings out
    const d = 9 + s;
    tone(note(d), { dur: 0.9, attack: 0.004, type: 'sine', peak: 0.11 });
    tone(note(d + 3), { at: 0.07, dur: 0.85, attack: 0.004, type: 'sine', peak: 0.075 });
    tone(note(d) * 2.76, { dur: 0.22, attack: 0.001, type: 'sine', peak: 0.022 });
    hiss({ type: 'highpass', freq: 4200, dur: 0.55, attack: 0.12, peak: 0.035 });
    if (s >= 6) [5, 10, 14, 17, 20].forEach((n, i) => tone(note(n), { at: 0.22 + i * 0.09, dur: 1.9, attack: 0.012, type: 'sine', peak: 0.06 }));
  },
  chain: ({ tone, hiss }) => { // into the chain: a thud, and it rattles on
    tone(84, { to: 40, dur: 0.45, attack: 0.002, type: 'sine', peak: 0.3 });
    for (let i = 0; i < 9; i++) {
      const at = i * 0.056 + (i % 2) * 0.018;
      hiss({ at, type: 'bandpass', freq: 2500 + 700 * (i % 3), q: 7, dur: 0.09, peak: 0.17 - i * 0.013 });
      tone(note(17 - (i % 4)) * 1.93, { at, dur: 0.07, attack: 0.001, type: 'triangle', peak: 0.035 });
    }
  },
  thock: ({ tone, hiss }) => { // somebody behind the glass types, slowly
    tone(170, { to: 92, dur: 0.075, attack: 0.001, type: 'sine', peak: 0.16 });
    hiss({ type: 'bandpass', freq: 1350, q: 2, dur: 0.035, attack: 0.001, peak: 0.1 });
  },
  vast: ({ tone, hush }) => { // you look back: all of it at once
    hush(4, 0.55);
    [-10, -5, 0, 3, 7].forEach((d, i) => tone(note(d), { at: i * 0.4, dur: 4.8 - i * 0.4, attack: 1.3, type: 'sine', peak: 0.06 }));
  },
  arrive: ({ tone }) => { // a message comes in, on a very large phone
    [[12, 0], [17, 0.15]].forEach(([d, at]) => {
      tone(note(d), { at, dur: 1.2, attack: 0.003, type: 'sine', peak: 0.12 });
      tone(note(d) * 2.01, { at, dur: 0.35, attack: 0.002, type: 'sine', peak: 0.022 });
    });
  },
});
const CAUGHT = {
  wardens: ({ tone, hiss, hush }) => { // STOP: a stamp, and the word twice, as they say everything
    hush(1.5);
    tone(130, { to: 42, dur: 0.4, attack: 0.003, type: 'sine', peak: 0.4 });
    hiss({ type: 'lowpass', freq: 900, dur: 0.09, peak: 0.24 });
    for (const at of [0.07, 0.27]) {
      tone(note(6), { at, dur: 0.14, attack: 0.002, type: 'square', peak: 0.1, cut: 2400 });
      tone(note(1), { at, dur: 0.14, attack: 0.002, type: 'square', peak: 0.075, cut: 1400 });
    }
  },
  strays: ({ tone, hiss, hush }) => { // mine: it is gone, and it giggles as it goes
    hush(1);
    hiss({ type: 'bandpass', freq: 500, to: 6000, q: 2, dur: 0.24, peak: 0.34 });
    [12, 14, 16, 14, 17].forEach((d, i) => tone(note(d), { at: 0.2 + i * 0.07, dur: 0.06, attack: 0.002, type: 'square', peak: 0.075, cut: 3200, to: note(d) * 1.2 }));
  },
  socks: ({ tone, hiss, hush }) => { // something soft sticks to your screen, and is glad about it
    hush(1);
    hiss({ type: 'lowpass', freq: 300, to: 2200, q: 8, dur: 0.16, peak: 0.28 });
    tone(170, { to: 380, dur: 0.14, type: 'sine', peak: 0.28 });
    tone(note(15), { at: 0.16, dur: 0.5, attack: 0.002, type: 'sine', peak: 0.1 });
    tone(note(17), { at: 0.26, dur: 0.5, attack: 0.002, type: 'sine', peak: 0.07 });
  },
};

// a friend says hello (and a block that takes a gang's colour says whose it is now)
const GREET = {
  wardens: ({ tone }) => [0, 0.22].forEach(at => tone(note(10), { at, dur: 0.16, attack: 0.002, type: 'square', peak: 0.07, cut: 2600 })),
  strays: ({ tone }) => [0, 0.16].forEach((at, k) => [14, 17].forEach((d, i) => {
    tone(note(d) * (1 + 0.012 * k), { at: at + i * 0.06, dur: 0.07, attack: 0.002, type: 'sawtooth', peak: 0.1, cut: 3200 });
  })),
  socks: ({ tone }) => [10, 12, 14, 17].forEach((d, i) => tone(note(d), { at: i * 0.07, dur: 0.4, attack: 0.002, type: 'sine', peak: 0.045 })),
};

// each station's sting
const STINGS = {
  wardens: ({ tone }) => [0, 0.34].forEach(at => [7, 7, 10].forEach((d, i) => { // CHANNEL ONE, and that was CHANNEL ONE
    tone(note(d), { at: 0.12 + at + i * 0.09, dur: 0.08, attack: 0.002, type: 'square', peak: 0.065, cut: 2200 });
  })),
  strays: ({ tone }) => { // two who do not agree which of them this is
    [8, 10, 9].forEach((d, i) => tone(note(d + 5), { at: 0.12 + i * 0.07, dur: 0.07, type: 'sawtooth', peak: 0.11, cut: 3000 }));
    [8, 11, 12].forEach((d, i) => tone(note(d + 5) * 1.03, { at: 0.4 + i * 0.06, dur: 0.07, type: 'sawtooth', peak: 0.13, cut: 2400 }));
  },
  socks: ({ tone }) => [8, 10, 12, 14, 17].forEach((d, i) => tone(note(d), { at: 0.1 + i * 0.06, dur: 0.35, attack: 0.002, type: 'sine', peak: 0.048 })),
};

// two sounds can be cut short: a warning, which is not started again while it sounds, and a countdown, which starts anew
const HELD_AS = { tick: 'warn', spill: 'count' };
const LASTS = { warn: 1.2, count: 5 };
const ENDS = { caught: ['warn'], gone: ['warn'], badge: ['warn'], greet: ['warn'], spill: ['count'], back: ['count'], lost: ['count'] };
// what is heard of trouble that is near but has not noticed you, and how often
const LURK = { eye: ['whirr', 1.8], thief: ['rustle', 1.3], seller: ['jingle', 2.8] };

export const SOUNDS = Object.keys(RECIPES);

// The pad: one tone that is always there, then a layer per brain level. Two chords take turns.
const PAD = [
  { loud: 0.05, type: 'sawtooth', chords: [[-5], [-5]] },
  { loud: 0.028, type: 'sawtooth', chords: [[-2, 0], [-3, -1]] },
  { loud: 0.03, type: 'triangle', chords: [[1, 3], [1, 2]] },
  { loud: 0.022, type: 'triangle', chords: [[4, 5], [3, 6]] },
  { loud: 0.012, type: 'triangle', chords: [[7, 8], [8, 10]] },
];
const CHORD_MS = 12000;

const TRACK = 0.25; // every track's gain: at "full" the music goes out between -32 and -26 dBFS, under the effects
const STORE = 'aimindcraft-he-sound';
// the two levels of an object that has them
const levelsIn = from => Object.fromEntries(['music', 'sounds'].filter(k => Number.isFinite(from?.[k])).map(k => [k, clamp(from[k], 0, 1)]));

// spots [{ id, x, z, r, out }]: where the places' tracks are heard (music.js)
let latest = null;
export const soundNow = () => latest;
export function createAudio({ spots = [] } = {}) {
  let ctx = null, master, sounds, volume, music, pad, noise, layers, breeze, breezeTone, humGain, humTone, voices, shore, near;
  let level = 0, muted = false, chord = 0, blown = -1, hummed = '', washed = -1, neared = -1, nextBird = 0, heard = 0, nextRing = 0;
  let wire, belt, wired = -1, belted = -1, speakerLow, speakerHigh;
  let rush, rushTone, gust, drone, sailed = '', droned = 0; // the crossing
  const held = new Map(), lurked = {};
  // Making the first AudioContext stalls the page, on the very key press that should start you moving.
  // Asking for the list of devices at load wakes the audio system early (no prompt, nothing is kept).
  globalThis.navigator?.mediaDevices?.enumerateDevices?.().catch(() => {});
  globalThis.document?.addEventListener?.('visibilitychange', () => { // a hidden tab is silent
    if (ctx) (document.hidden ? ctx.suspend() : ctx.resume())?.catch?.(() => {});
  });

  const loud = { music: 1, sounds: 1 }; // the menu has them apart, and this browser remembers
  try { Object.assign(loud, levelsIn(JSON.parse(localStorage.getItem(STORE)))); } catch { /* storage can be off */ }
  // every track's bytes, the few that are decoded, those that can be heard, and where each was left
  const bytes = new Map(), buffers = new Map(), live = new Map(), left = new Map(), used = new Map(), failed = new Set();
  let manifest = null, loading = null, decoding = false, present = null, since = {}, silent = false;

  function gainNode(value, to) {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  }

  function filterNode(type, freq, q, to) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    return f;
  }

  function envelope(from, t, attack, dur, peak, out) {
    const g = gainNode(0, out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    from.connect(g);
    from.start(t);
    from.stop(t + dur + 0.05);
  }

  function tone(freq, { at = 0, dur = 0.15, attack = 0.006, type = 'triangle', peak = 0.2, to, cut, out = sounds } = {}) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    envelope(osc, t, attack, dur, peak, cut ? filterNode('lowpass', cut, 0.7, out) : out);
  }

  function hiss({ at = 0, dur = 0.08, attack = 0.003, type = 'bandpass', freq = 1500, q = 1, peak = 0.2, to, out = sounds } = {}) {
    const t = ctx.currentTime + at;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
    source.connect(filter);
    // the envelope goes after the filter; the source is what starts and stops
    const g = gainNode(0, out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filter.connect(g);
    source.start(t);
    source.stop(t + dur + 0.05);
  }

  function hush(seconds, to = 0.1) {
    const t = ctx.currentTime;
    music.gain.cancelScheduledValues(t);
    music.gain.setTargetAtTime(to, t, 0.05);
    music.gain.setTargetAtTime(1, t + seconds, 0.4);
  }

  // a sound that is held is cut short at once, without a click
  function stopHeld(name) {
    const one = held.get(name);
    if (!one) return;
    held.delete(name);
    one.out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    if (name === 'warn') hush(0, 1); // the music does not wait for a warning that is over
  }

  // where a sound goes: straight to the sounds, or through its own loudness and its own place from left to right
  function outlet(loud, pan, own) {
    if (!own && !(loud < 1) && !pan) return sounds;
    let into = sounds;
    const panner = pan && ctx.createStereoPanner?.();
    if (panner) {
      panner.pan.value = clamp(pan, -1, 1);
      panner.connect(sounds);
      into = panner;
    }
    return gainNode(Number.isFinite(loud) ? clamp(loud, 0, 1) : 1, into);
  }

  // a world that names no places of its own (the big island): those of its ground that have a track
  async function placed() {
    if (spots.length) return;
    const { ARRIVE = [] } = await import('./world/here.js').catch(() => ({})); // (in a test there may be no ground)
    spots = ARRIVE.filter(a => Object.hasOwn(MORE, a.id)).map(({ id, x, z, r }) => ({ id, x, z, r, out: 8 }));
  }

  // the manifest, then the files one after the other. Whatever fails, the rest goes on
  async function load() {
    const get = async name => {
      const got = await fetch(new URL(`music/${name}`, import.meta.url));
      if (!got.ok) throw new Error(`${got.status} ${name}`);
      return got;
    };
    await placed();
    const list = await (await get('manifest.json')).json();
    manifest = { ...list, places: more(list) };
    const { title, roam, contest, places } = manifest;
    for (const file of new Set([title, roam, contest, ...Object.values(places)].filter(Boolean))) {
      try { bytes.set(file, await (await get(file)).arrayBuffer()); } catch { failed.add(file); }
    }
  }

  // one at a time, the most wanted first. Over HELD, the one that was wanted longest ago goes
  function decode(list) {
    for (const file of list) used.set(file, ctx.currentTime);
    const file = !decoding && list.find(f => bytes.has(f) && !buffers.has(f));
    if (!file) return;
    if (buffers.size >= HELD) {
      const [spare] = [...buffers.keys()].filter(f => !list.includes(f) && !live.has(f)).sort((a, b) => used.get(a) - used.get(b));
      if (!spare) return; // one of them is still fading out
      buffers.delete(spare);
    }
    decoding = true;
    ctx.decodeAudioData(bytes.get(file).slice(0)) // decoding empties the array it is given
      .then(buffer => buffers.set(file, buffer), () => failed.add(file))
      .finally(() => { decoding = false; });
  }

  function fade(param, to, seconds) {
    const t = ctx.currentTime, from = param.value; // read first: a fade may be under way
    param.cancelScheduledValues(t);
    param.setValueAtTime(from, t);
    param.linearRampToValueAtTime(to, t + seconds);
  }

  // from one track to the next (null: to the pad; quiet: not even the pad). A track goes on where it was left
  function turn(file, quiet = false) {
    const t = ctx.currentTime, seconds = file && file === manifest.contest ? 0.8 : present === manifest.contest ? 2 : 2.5;
    const old = live.get(present);
    if (old) {
      fade(old.gain.gain, 0, seconds);
      old.off = t + seconds;
    }
    if (file) {
      let one = live.get(file); // still fading out: it comes back as it is
      if (!one) {
        const source = ctx.createBufferSource(), gain = gainNode(0, music), from = left.get(file) ?? 0;
        source.buffer = buffers.get(file);
        source.loop = true;
        source.connect(gain);
        source.start(0, from);
        live.set(file, (one = { source, gain, from, at: t }));
      }
      fade(one.gain.gain, TRACK, seconds);
      one.off = null;
    }
    fade(pad.gain, file || quiet ? 0 : 1, seconds);
    present = file;
    silent = quiet;
  }

  // a track that has faded out stops, and its place in it is kept
  function rest() {
    for (const [file, one] of live) {
      if (one.off === null || ctx.currentTime < one.off) continue;
      left.set(file, (one.from + ctx.currentTime - one.at) % one.source.buffer.duration);
      one.source.stop();
      one.gain.disconnect();
      live.delete(file);
    }
  }

  function setLayers() {
    layers.forEach((layer, i) => layer.gain.gain.setTargetAtTime(i === 0 || i <= level ? PAD[i].loud : 0, ctx.currentTime, 0.8));
  }

  function nextChord() {
    chord = 1 - chord;
    layers.forEach((layer, i) => layer.voices.forEach(({ osc, voice }) => {
      osc.frequency.setTargetAtTime(note(PAD[i].chords[chord][voice]), ctx.currentTime, 1.2);
    }));
  }

  function build() {
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);
    master = gainNode(muted ? 0 : 1, limiter);
    sounds = gainNode(loud.sounds, master); // all that is not music
    volume = gainNode(loud.music, master);
    speakerHigh = filterNode('lowpass', 20000, 0.7, volume); // a station's small loudspeaker: wide open until it speaks
    speakerLow = filterNode('highpass', 10, 0.7, speakerHigh);
    music = gainNode(1, speakerLow); // hush() dips this one
    pad = gainNode(1, music);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // a soft low-pass that a very slow oscillator opens and closes
    const soft = filterNode('lowpass', 800, 0.7, pad);
    const breath = ctx.createOscillator();
    breath.frequency.value = 0.06;
    breath.connect(gainNode(250, soft.frequency));
    breath.start();

    layers = PAD.map(spec => {
      const gain = gainNode(0, soft);
      const voices = spec.chords[chord].flatMap((step, voice) => [-6, 6].map(cents => {
        const osc = ctx.createOscillator();
        osc.type = spec.type;
        osc.frequency.value = note(step);
        osc.detune.value = cents;
        osc.connect(gain);
        osc.start();
        return { osc, voice };
      }));
      return { gain, voices };
    });
    setLayers();
    const timer = setInterval(nextChord, CHORD_MS);
    timer.unref?.();

    breeze = gainNode(0, sounds);
    breezeTone = filterNode('lowpass', 300, 0.8, breeze);
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    air.connect(breezeTone);
    air.start();

    // the wisp's own hum: two quiet sines
    humGain = gainNode(0, sounds);
    humTone = filterNode('lowpass', 2000, 0.5, humGain);
    voices = [-5, -2].map(step => {
      const osc = ctx.createOscillator();
      osc.frequency.value = note(step);
      osc.connect(humTone);
      osc.start();
      return { osc, step };
    });

    // the surf: noise that swells and falls
    shore = gainNode(0, sounds);
    const swell = gainNode(0.6, shore), foam = filterNode('lowpass', 750, 0.6, swell), wave = ctx.createOscillator(), sea = ctx.createBufferSource();
    wave.frequency.value = 0.13;
    wave.connect(gainNode(0.4, swell.gain));
    wave.start();
    sea.buffer = noise;
    sea.loop = true;
    sea.connect(foam);
    sea.start();

    // the hum of a dotted place
    near = gainNode(0, sounds);
    for (const cents of [-4, 5]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = note(5);
      osc.detune.value = cents;
      osc.connect(near);
      osc.start();
    }

    // a cable near you, and the lane under you
    wire = gainNode(0, sounds);
    const wireTone = filterNode('lowpass', 520, 0.8, wire);
    for (const cents of [-7, 6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = note(-10);
      osc.detune.value = cents;
      osc.connect(wireTone);
      osc.start();
    }
    belt = gainNode(0, sounds);
    const rumble = filterNode('lowpass', 170, 0.9, belt), roll = ctx.createBufferSource();
    roll.buffer = noise;
    roll.loop = true;
    roll.connect(rumble);
    roll.start();

    // the crossing: the water along the hull, the wind behind a lit gate, and the drone of the eye
    rush = gainNode(0, sounds);
    rushTone = filterNode('bandpass', 500, 0.5, rush);
    const wash = ctx.createBufferSource();
    wash.buffer = noise;
    wash.loop = true;
    wash.connect(rushTone);
    wash.start();
    gust = gainNode(0, sounds);
    const whistle = filterNode('bandpass', 1500, 4, gust), wail = ctx.createOscillator(), sigh = ctx.createBufferSource();
    wail.frequency.value = 0.55;
    wail.connect(gainNode(320, whistle.frequency));
    wail.start();
    sigh.buffer = noise;
    sigh.loop = true;
    sigh.connect(whistle);
    sigh.start();
    const beat = gainNode(0.75, sounds), under = filterNode('lowpass', 240, 2, beat), slow = ctx.createOscillator();
    drone = gainNode(0, under); // its own loudness comes first, as for every layer
    slow.frequency.value = 4.5;
    slow.connect(gainNode(0.25, beat.gain));
    slow.start();
    for (const freq of [55, 82.9]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.connect(drone);
      osc.start();
    }
  }

  const api = {
    // Call from a click or a key press, or the browser stays silent.
    start() {
      if (!ctx) {
        const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Context) return;
        ctx = new Context();
        build();
      }
      if (ctx.state === 'suspended') ctx.resume()?.catch?.(() => {});
    },
    // every frame, so the first call means the world is up: then the tracks are fetched.
    // mode: 'title' | 'contest' | 'walk' | 'quiet'; x, z: where you stand
    scene(mode, x, z) {
      loading ??= load().catch(() => {}); // no manifest: the pad goes on
      if (!ctx || !manifest) return;
      const t = ctx.currentTime, ok = file => !failed.has(file);
      since = enter(since, spots, x, z, t);
      const want = pick(manifest, spots, since, mode, t, ok);
      decode(shortlist(manifest, spots, x, z, want, present, ok));
      const quiet = mode === 'quiet';
      if ((want !== present || quiet !== silent) && (!want || buffers.has(want))) turn(want, quiet); // until it is ready, the present one goes on
      rest();
    },
    // set { music, sounds }, either or both, 0 to 1; returns both
    levels(next) {
      if (next) {
        Object.assign(loud, levelsIn(next));
        try { localStorage.setItem(STORE, JSON.stringify(loud)); } catch { /* storage can be off */ }
        if (ctx) {
          volume.gain.setTargetAtTime(loud.music, ctx.currentTime, 0.02);
          sounds.gain.setTargetAtTime(loud.sounds, ctx.currentTime, 0.02);
        }
      }
      return { ...loud };
    },
    // for checks
    get track() { return { now: present, ready: [...buffers.keys()], failed: [...failed] }; },
    // `step` moves the pitch up the scale.
    play(name, { step = 0, voice, loud, pan } = {}) {
      if (!ctx || !Object.hasOwn(RECIPES, name)) return null;
      const group = HELD_AS[name], t = ctx.currentTime;
      ENDS[name]?.forEach(stopHeld); // what this one puts an end to
      if (group && held.get(group)?.until > t) return held.get(group).handle; // still sounding: not again
      const out = outlet(loud, pan, group);
      const vary = 1 + (Math.random() - 0.5) * 0.006;
      const kit = { tone: (freq, o = {}) => tone(freq * vary, { ...o, to: o.to && o.to * vary, out }), hiss: o => hiss({ ...o, out }), hush };
      RECIPES[name](kit, clamp(Math.round(step) || 0, -10, 20), voice);
      if (!group) return null;
      const handle = { stop: () => { if (held.get(group)?.handle === handle) stopHeld(group); } };
      held.set(group, { out, handle, until: t + LASTS[group] });
      return handle;
    },
    // call every frame with the nearest of its kind that has not noticed you: near 0 (none) to 1, pan -1 to 1
    lurk(kind, near, pan = 0) {
      if (!ctx || !LURK[kind]) return;
      const k = clamp(near || 0, 0, 1), [name, every] = LURK[kind];
      if (!k) { lurked[kind] = 0; return; } // the next one that comes is heard at once
      if (ctx.currentTime < lurked[kind]) return;
      lurked[kind] = ctx.currentTime + every * (1.4 - 0.65 * k); // nearer: oftener
      this.play(name, { loud: 0.12 + 0.88 * k * k, pan });
    },
    // 0 far from a cable, 1 on it
    cable(k) {
      if (!ctx) return;
      const s = Math.round(clamp(k || 0, 0, 1) * 20) / 20;
      if (s === wired) return;
      wired = s;
      wire.gain.setTargetAtTime(0.035 * s, ctx.currentTime, 0.12);
    },
    // 1 on a moving lane, 0 off it
    lane(k) {
      if (!ctx) return;
      const s = Math.round(clamp(k || 0, 0, 1) * 20) / 20;
      if (s === belted) return;
      belted = s;
      belt.gain.setTargetAtTime(0.11 * s, ctx.currentTime, 0.12);
    },
    // a gang's station speaks for so long: its sting, and the music as if from a small loudspeaker
    radio(station, seconds = 6) {
      if (!ctx) return;
      this.play('sting', { voice: station });
      const t = ctx.currentTime;
      for (const [filter, small, open] of [[speakerLow, 480, 10], [speakerHigh, 2600, 20000]]) {
        filter.frequency.cancelScheduledValues(t);
        filter.frequency.setTargetAtTime(small, t, 0.08);
        filter.frequency.setTargetAtTime(open, t + seconds, 0.3);
      }
    },
    // 0 leaves the one tone; then a layer for each place awake, up to 4.
    brain(n) {
      level = clamp(Math.round(n) || 0, 0, 4);
      if (ctx) setLayers();
    },
    // metres a second: the wind rises with it
    wind(speed) {
      if (!ctx) return;
      const s = Math.round(clamp(speed / 14.5, 0, 1) * 40) / 40;
      if (s === blown) return;
      blown = s;
      breeze.gain.setTargetAtTime(0.012 + 0.13 * s * s, ctx.currentTime, 0.25);
      breezeTone.frequency.setTargetAtTime(260 + 1100 * s, ctx.currentTime, 0.25);
    },
    // .01 at rest to .04 at full speed, a tone higher in a leap, muffled in the sea
    hum(speed, leaping, sea) {
      if (!ctx) return;
      const s = Math.round(clamp(speed / 14.5, 0, 1) * 20) / 20, key = `${s} ${leaping} ${sea}`;
      if (key === hummed) return;
      hummed = key;
      humGain.gain.setTargetAtTime(0.01 + 0.03 * s, ctx.currentTime, 0.2);
      humTone.frequency.setTargetAtTime(sea ? 130 : 2000, ctx.currentTime, 0.1);
      for (const { osc, step } of voices) osc.frequency.setTargetAtTime(note(step) * (leaping ? 2 ** (2 / 12) : 1), ctx.currentTime, 0.06);
    },
    // 0 far from the water, 1 at its edge
    surf(k) {
      if (!ctx) return;
      const s = Math.round(clamp(k, 0, 1) * 20) / 20;
      if (s === washed) return;
      washed = s;
      shore.gain.setTargetAtTime(0.09 * s, ctx.currentTime, 0.4);
    },
    // how near a dotted place is, 0 to 1
    near(k) {
      if (!ctx) return;
      const s = Math.round(clamp(k, 0, 1) * 20) / 20;
      if (s === neared) return;
      neared = s;
      near.gain.setTargetAtTime(0.02 * s, ctx.currentTime, 0.06);
    },
    // birds, the one natural sound: call every frame with how many there are, 0 to 1.5
    birds(k) {
      if (!ctx) return;
      const t = ctx.currentTime, more = k > heard + 0.3; // you have just come to them: the first one sings at once
      heard = k;
      if (k <= 0 || (t < nextBird && !more)) return;
      nextBird = t + (1 + Math.random() * 3.5) / (0.35 + k);
      let f = 2300 + Math.random() * 1700;
      for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) {
        const bend = Math.random() > 0.5 ? 1.35 : 0.78;
        tone(f, { at: i * 0.11 + Math.random() * 0.03, dur: 0.08, attack: 0.012, type: 'sine', peak: 0.012 + 0.016 * Math.min(1, k), to: f * bend });
        f *= 0.9 + Math.random() * 0.22;
      }
    },
    // her phone: call every frame with how near it you are, 0 to 1. At 0 it does not ring
    ring(k) {
      if (!ctx || !(k > 0) || ctx.currentTime < nextRing) return;
      nextRing = ctx.currentTime + RING_EVERY;
      const loud = 0.25 + 0.75 * Math.min(1, k);
      RECIPES.ringtone({ tone: (freq, o) => tone(freq, { ...o, peak: o.peak * loud }) });
    },
    // the crossing, every frame: the boat's metres a second, the wind it is in (0 none, 1 the breeze, more behind a
    // lit gate or in a gust), and whether it lies in fog
    boat(speed, wind = 1, fog = false) {
      if (!ctx) return;
      const s = Math.round(clamp(speed / 15, 0, 1.2) * 30) / 30, w = Math.round(clamp(wind - 1, 0, 1) * 10) / 10, key = `${s} ${w} ${Boolean(fog)}`;
      if (key === sailed) return;
      sailed = key;
      const t = ctx.currentTime, dull = fog ? 0.55 : 1;
      rush.gain.setTargetAtTime(s ? (0.014 + 0.09 * s * s) * dull : 0, t, 0.25);
      rushTone.frequency.setTargetAtTime((230 + 640 * s) * dull, t, 0.25);
      gust.gain.setTargetAtTime(0.055 * w, t, 0.3);
    },
    // how near the eye's light on the water is, 0 to 1
    eyeNear(k) {
      if (!ctx) return;
      const s = Math.round(clamp(k || 0, 0, 1) * 20) / 20;
      if (s === droned) return;
      droned = s;
      drone.gain.setTargetAtTime(0.085 * s * s, ctx.currentTime, 0.2);
    },
    mute(on) {
      muted = Boolean(on);
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02);
    },
  };
  latest = api;
  return api;
}
