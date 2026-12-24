// Every sound is synthesised here. Pitches come from one scale, A C D E G, so overlaps stay in key.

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
};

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

export function createAudio() {
  let ctx = null, master, sfx, music, noise, layers, breeze, breezeTone, humGain, humTone, voices, shore, near;
  let level = 0, muted = false, chord = 0, blown = -1, hummed = '', washed = -1, neared = -1, nextBird = 0, heard = 0;
  // Making the first AudioContext stalls the page, on the very key press that should start you moving.
  // Asking for the list of devices at load wakes the audio system early (no prompt, nothing is kept).
  globalThis.navigator?.mediaDevices?.enumerateDevices?.().catch(() => {});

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

  function tone(freq, { at = 0, dur = 0.15, attack = 0.006, type = 'triangle', peak = 0.2, to, cut } = {}) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    envelope(osc, t, attack, dur, peak, cut ? filterNode('lowpass', cut, 0.7, sfx) : sfx);
  }

  function hiss({ at = 0, dur = 0.08, attack = 0.003, type = 'bandpass', freq = 1500, q = 1, peak = 0.2, to } = {}) {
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
    const g = gainNode(0, sfx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filter.connect(g);
    source.start(t);
    source.stop(t + dur + 0.05);
  }

  function hush(seconds) {
    const t = ctx.currentTime;
    music.gain.cancelScheduledValues(t);
    music.gain.setTargetAtTime(0.1, t, 0.05);
    music.gain.setTargetAtTime(1, t + seconds, 0.4);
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
    sfx = gainNode(1, master);
    music = gainNode(1, master);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // a soft low-pass that a very slow oscillator opens and closes
    const soft = filterNode('lowpass', 800, 0.7, music);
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

    breeze = gainNode(0, master);
    breezeTone = filterNode('lowpass', 300, 0.8, breeze);
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    air.connect(breezeTone);
    air.start();

    // the wisp's own hum: two quiet sines
    humGain = gainNode(0, master);
    humTone = filterNode('lowpass', 2000, 0.5, humGain);
    voices = [-5, -2].map(step => {
      const osc = ctx.createOscillator();
      osc.frequency.value = note(step);
      osc.connect(humTone);
      osc.start();
      return { osc, step };
    });

    // the surf: noise that swells and falls
    shore = gainNode(0, master);
    const swell = gainNode(0.6, shore), foam = filterNode('lowpass', 750, 0.6, swell), wave = ctx.createOscillator(), sea = ctx.createBufferSource();
    wave.frequency.value = 0.13;
    wave.connect(gainNode(0.4, swell.gain));
    wave.start();
    sea.buffer = noise;
    sea.loop = true;
    sea.connect(foam);
    sea.start();

    // the hum of a dotted place
    near = gainNode(0, master);
    for (const cents of [-4, 5]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = note(5);
      osc.detune.value = cents;
      osc.connect(near);
      osc.start();
    }
  }

  return {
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
    // `step` moves the pitch up the scale.
    play(name, { step = 0, voice } = {}) {
      if (!ctx || !Object.hasOwn(RECIPES, name)) return;
      const vary = 1 + (Math.random() - 0.5) * 0.006;
      const kit = { tone: (freq, o = {}) => tone(freq * vary, { ...o, to: o.to && o.to * vary }), hiss, hush };
      RECIPES[name](kit, clamp(Math.round(step) || 0, -10, 20), voice);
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
    mute(on) {
      muted = Boolean(on);
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02);
    },
  };
}
