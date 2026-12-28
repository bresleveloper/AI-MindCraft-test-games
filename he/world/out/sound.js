// The sounds of the world outside, made here: rain on the lane, one bird, the roller door, the bell of number 62, the
// shout of the party, the click of the photo. OUT's file. Silent until a key or a click, as browsers ask; M mutes it.
//   const sound = createSound(muted)    muted(): boolean, asked every frame by update
//   sound.update(rain 0..1, bird 0..1)  sound.play('door' | 'bell' | 'cheer' | 'shutter' | 'pop' | 'step' | 'kiss' |
//                                                  'zoom' | 'tune' | 'clap' | 'sign' | 'kevin' | 'hum' | 'stop' | 'wake')
export function createSound(muted = () => false) {
  let ctx = null, out = null, rainGain = null, noise = null, nextBird = 0, quiet = false;
  const level = () => {
    try { return Math.max(0, Math.min(1, JSON.parse(localStorage.getItem('aimindcraft-he-sound') ?? '{}').sounds ?? 1)); } catch { return 1; }
  };
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume()?.catch?.(() => {}); return; }
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    out = ctx.createGain();
    out.gain.value = level();
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0, brown = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; brown = (brown + .02 * w) / 1.02; d[i] = w * .6 + brown * 1.6; }
    const rain = ctx.createBufferSource();
    rain.buffer = noise;
    rain.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2600;
    band.Q.value = .45;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rain.connect(band).connect(rainGain).connect(out);
    rain.start();
  }
  if (typeof addEventListener === 'function') for (const type of ['keydown', 'pointerdown']) addEventListener(type, start);
  globalThis.document?.addEventListener?.('visibilitychange', () => { // a hidden tab is silent, as audio.js is
    if (ctx) (document.hidden ? ctx.suspend() : ctx.resume())?.catch?.(() => {});
  });

  function hiss({ at = 0, dur = .2, freq = 1000, q = 1, peak = .1, type = 'bandpass', to = null }) {
    const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise;
    src.loop = true; // it starts anywhere in the 2 s: without going round, a long one ran off the end and was cut
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + .012);
    g.gain.exponentialRampToValueAtTime(.0004, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + .05);
  }
  function tone(freq, { at = 0, dur = .2, peak = .08, type = 'sine', to = null, attack = .008 } = {}) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(.0003, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + .05);
  }

  const PLAY = {
    door() { // a roller door: a long low rattle, slat by slat
      for (let i = 0; i < 12; i++) { hiss({ at: i * .19, dur: .16, freq: 260 + i * 12, q: 3, peak: .22 }); tone(74 + i * 2, { at: i * .19, dur: .12, peak: .06, type: 'triangle' }); }
      tone(58, { at: 2.35, dur: .5, peak: .12, to: 46 });
    },
    bell() { for (const [f, k] of [[1318, 1], [1976, .45], [2637, .22], [3300, .1]]) tone(f, { dur: 1.6 * (k + .4), peak: .09 * k }); },
    cheer() { // everybody at once
      hiss({ dur: 1.3, freq: 900, to: 1700, q: .8, peak: .16 });
      for (let i = 0; i < 14; i++) tone(260 + Math.random() * 420, { at: Math.random() * .22, dur: .5 + Math.random() * .5, peak: .03, type: 'triangle', to: 420 + Math.random() * 420 });
      for (let i = 0; i < 10; i++) hiss({ at: .2 + Math.random() * 1.4, dur: .08, freq: 1800 + Math.random() * 1400, q: 1.5, peak: .09 }); // claps
    },
    pop() { hiss({ dur: .12, freq: 1600, q: .7, peak: .25 }); tone(180, { dur: .12, peak: .14, to: 60 }); },
    shutter() { hiss({ dur: .05, freq: 3200, q: 2, peak: .3 }); hiss({ at: .11, dur: .06, freq: 2100, q: 2, peak: .24 }); },
    step() { hiss({ dur: .07, freq: 420, q: 1.2, peak: .08 }); },
    kiss() { // a big one, from an aunt
      tone(520, { dur: .16, peak: .09, to: 1250, attack: .1 });
      hiss({ at: .15, dur: .07, freq: 2600, q: 1.6, peak: .22 });
      tone(1500, { at: .16, dur: .09, peak: .05, to: 700 });
    },
    // the makers' acts at the party (out/makers.js)
    zoom() { hiss({ dur: 1.3, freq: 500, to: 3200, q: 1.1, peak: .14 }); tone(220, { dur: 1.1, peak: .05, type: 'triangle', to: 660 }); },
    tune() { [523, 659, 784, 659, 880, 784, 659, 1046].forEach((f, i) => { tone(f, { at: i * .42, dur: .3, peak: .06, type: 'triangle' }); tone(f / 4, { at: i * .42, dur: .25, peak: .07 }); }); },
    clap() { for (let i = 0; i < 26; i++) hiss({ at: Math.random() * 1.1, dur: .06, freq: 1600 + Math.random() * 1600, q: 1.4, peak: .1 }); },
    sign() { for (let i = 0; i < 6; i++) hiss({ at: i * .07, dur: .05, freq: 3400 + (i % 2) * 900, q: 4, peak: .09 }); },
    kevin() { [[392, 0], [494, .16], [587, .32], [494, .56]].forEach(([f, at]) => tone(f, { at, dur: .18, peak: .07, type: 'square' })); },
    hum() { for (const [f, at] of [[294, 0], [330, .8], [370, 1.6], [294, 2.4]]) { tone(f, { at, dur: .85, peak: .09, attack: .2 }); tone(f * 1.5, { at, dur: .85, peak: .035, attack: .25 }); } },
    stop() { tone(440, { dur: .7, peak: .12, type: 'sawtooth', to: 55 }); },
    wake() { tone(220, { dur: .35, peak: .08, type: 'triangle', to: 880 }); tone(1318, { at: .3, dur: .5, peak: .06 }); },
    bird() {
      let f = 2600 + Math.random() * 900;
      for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) { tone(f, { at: i * .12, dur: .09, peak: .035, to: f * (Math.random() > .5 ? 1.3 : .8), attack: .02 }); f *= .92 + Math.random() * .2; }
    },
  };

  return {
    start,
    play(name) { if (ctx && !quiet) PLAY[name]?.(); },
    // rain: how much of it is heard. bird: how often the one bird sings
    update(rain, bird) {
      quiet = Boolean(muted());
      if (!ctx) return;
      out.gain.setTargetAtTime(quiet ? 0 : level(), ctx.currentTime, .05);
      rainGain.gain.setTargetAtTime(.16 * rain, ctx.currentTime, .4);
      if (bird > 0 && ctx.currentTime > nextBird) {
        nextBird = ctx.currentTime + (3.5 + Math.random() * 5) / bird;
        PLAY.bird();
      }
    },
  };
}
