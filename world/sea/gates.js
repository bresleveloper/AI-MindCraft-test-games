// The seven gates of the crossing (story-3, 1): your machines of the climb, huge, standing in the sea. HOME's file.
//   createGates(stage, kit, course) → { update(dt, t, boat, next), pass(id), shake(id), passed }
// A gate stands at (g.x, 0, g.z): two posts g.half to each side, its machine on the beam between them, facing the way
// you come (+z). lit: you asked, it glows and its wind blows; dark: you broke in, a chain lies over the left half;
// half: the tide opened it. All of them are drawn by the glass kit's one shader; prime() compiles it before the start.
import { lin } from '../view/shade.js';

const FAR = 'dist*=.42;'; // the night air is thinner for them: you see the next two from far off
const BASE = 13.45;       // m: the top of the beam, where the machines stand
const TAU = Math.PI * 2;
const TONE = {
  lit: { k: 1, ek: 1.15, glow: .17, line: '#FFC46B' },
  half: { k: .72, ek: .82, glow: .07, line: '#BFD4FF' },
  dark: { k: .36, ek: .55, glow: .02, line: '#FF5A6A' },
};
const mix = (a, b, t) => a + (b - a) * t;
const fract = x => x - Math.floor(x);
// a circle of points round (x, y, z), flat in the x-z plane
const ring = (x, y, z, r, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU) * r, y, z + Math.sin(i / n * TAU) * r]);
const BALL = [.05, .51, .8, .97, .97, .8, .51, .05], ACROSS = [-1, -.86, -.6, -.25, .25, .6, .86, 1];

export function prime(kit) { // the shader of the gates exists from the start, so that no frame waits for it
  return kit.build().paint('#000000').box(0, -60, 0, .1, .1, .1).done('sea:prime', { cast: false, more: FAR });
}

// ---- the machines, each about 8 m tall, its foot on the beam ----
// m: { b, paint(face, rim, power, glow), light(colour, k), part(name, [x, y, z], (b, paint, light)), half, lamp(...) }
const MACHINES = {
  fridge({ b, paint, light }, y) {
    paint('#2FD6B0', '#D6F4FF').box(0, y + 4, 0, 4.8, 8, 3.1, { bevel: .55, foot: .75 });
    paint('#27BE9D', '#D6F4FF', .8).box(0, y + 6.35, 1.62, 4.4, 2.9, .22, { bevel: .08 }).box(0, y + 2.45, 1.62, 4.4, 4.5, .22, { bevel: .08 });
    paint('#D6F4FF', '#FFFFFF', .6, .3).tube([[1.75, y + 5.3, 1.98], [1.75, y + 7.1, 1.98]], .15, 6).tube([[1.75, y + 2.2, 1.98], [1.75, y + 4.2, 1.98]], .15, 6);
    paint('#081222', '#D6F4FF').box(-.75, y + 6.4, 1.76, 2.2, 1.6, .06, { bevel: .02 }); // its screen: nobody knows why
    light('#9FEAFF', .9).box(-.75, y + 6.4, 1.81, 1.85, 1.25, .02, { bevel: 0, rim: false });
    paint('#081222', '#081222', 0, 0).box(-.75, y + 6.55, 1.83, 1.2, .14, .01, { bevel: 0, rim: false }).box(-1.0, y + 6.2, 1.83, .7, .14, .01, { bevel: 0, rim: false });
    paint('#FF6F7A', '#FFFFFF', 0, .5).box(-1.5, y + 4.0, 1.78, .45, .45, .1, { bevel: .1 });
    paint('#5AA8FF', '#FFFFFF', 0, .5).box(-.1, y + 1.2, 1.78, .4, .4, .1, { bevel: .1 });
    paint('#E4ECFF', '#FFFFFF', 0, .25).box(-1.3, y + 3.15, 1.76, 1.2, 1.5, .05, { bevel: 0 });
  },

  printer({ b, paint, part }, y) {
    paint('#5668DC', '#BCD0FF').box(0, y + 1.7, 0, 7.6, 3.4, 4.2, { bevel: .5, foot: .75 });
    paint('#7482F0', '#BCD0FF').box(0, y + 3.65, -.35, 6.8, .5, 3.1, { bevel: .18 });
    paint('#081222', '#BCD0FF', .5).box(0, y + 1.35, 2.12, 5.6, .5, .08, { bevel: .03 });
    paint('#34509E', '#BCD0FF').box(0, y + .55, 2.95, 5.8, .18, 1.9, { bevel: .05 });
    b.push([0, y + 5.1, -1.35], [-.32, 0, 0]); // the paper that feeds it
    paint('#E4ECFF', '#FFFFFF', .3, .55).box(0, 0, 0, 4.4, 3.0, .1, { bevel: .02 });
    paint('#0C1630', '#0C1630', 0, 0);
    for (const [at, w] of [[.85, 3.2], [.35, 2.6], [-.15, 3.0], [-.65, 1.8]]) b.box(-(3.2 - w) / 2, at, .07, w, .14, .02, { bevel: 0, rim: false });
    b.pop();
    ['#5CF2A5', '#FF8266', '#7FD6FF'].forEach((c, i) => paint(c, '#FFFFFF', 0, 1.4).box(2.1 + i * .55, y + 3.96, .6, .3, .12, .3, { bevel: .03, rim: false }));
    // the sheet that slides out, over and over
    return { sheet: part('sheet', [0, y + 1.3, 2.2], (s, sp) => sp('#E4ECFF', '#FFFFFF', 0, .55).quad([-2.4, 0, 0], [2.4, 0, 0], [2.4, -.5, 1.75], [-2.4, -.5, 1.75], { n: [0, 1, .3], rim: false })) };
  },

  bell({ b, paint, part }, y) {
    paint('#3D5C9A', '#CDEFFF').round(0, 0, 1.6, y, y + .4, 12);
    paint('#3C7FB0', '#CDEFFF').box(0, y + 2.1, 0, .95, 3.6, .95, { bevel: .2 }).box(2.0, y + 3.5, 0, 3.3, .3, .3, { bevel: .06 });
    paint('#9FE4FF', '#FFFFFF', .8, .35).tube([[3.5, y + 3.4, 0], [3.5, y + 2.9, 0], [3.5, y + 1.9, 0], [3.5, y + 1.35, 0]], [.15, .75, 1.05, 1.45], 20);
    paint('#CDEFFF', '#FFFFFF', 0, .8).tube([[3.5, y + 1.35, 0], [3.5, y + .95, 0]], .24, 10);
    return { // the head of the doorbell turns to look at you
      head: part('head', [0, y + 3.9, 0], (h, hp, hl) => {
        hp('#34AEE0', '#CDEFFF').box(0, 1.9, 0, 3.6, 3.8, 1.9, { bevel: .85 });
        hp('#CDEFFF', '#FFFFFF').box(0, 4.0, .5, 4.0, .34, 2.9, { bevel: .12 });
        h.push([0, 2.2, .97], [Math.PI / 2, 0, 0]);
        hp('#CDEFFF', '#FFFFFF', 1.4, .25).tube(ring(0, .12, 0, 1.25), .15, 6);
        hl('#CFF2FF', 1).round(0, 0, 1.05, 0, .2, 30);
        hp('#030208', '#6FA8FF', 2, 0).round(0, 0, .42, .2, .32, 22);
        h.pop();
        h.push([0, .65, .97], [Math.PI / 2, 0, 0]);
        hl('#FFFFFF', .7).round(0, 0, .34, 0, .16, 18);
        h.pop();
      }),
    };
  },

  vacuum({ b, paint, light, part }, y) {
    b.push([0, y + 3.55, .15], [Math.PI / 2 - .32, 0, 0]); // Dusty, stood up to face you
    paint('#1F86A8', '#CFF6FF').round(0, 0, 3.6, -.55, .5, 40, { bevel: .25 });
    paint('#CFF6FF', '#FFFFFF', 1.2).tube(ring(0, .5, 0, 3.42, 40), .17, 6);
    paint('#17627F', '#CFF6FF').round(0, 0, 2.7, .5, .72, 36, { bevel: .1 });
    paint('#1F86A8', '#CFF6FF', 1.1).round(0, .5, 1.1, .72, 1.2, 28, { bevel: .2 });
    for (const s of [-1, 1]) {
      light('#E8FBFF', 1).round(s * 1.35, -1.25, .46, .72, 1.02, 18);
      paint('#030208', '#030208', 0, 0).round(s * 1.35, -1.36, .19, 1.02, 1.1, 12);
    }
    paint('#CFF6FF', '#FFFFFF', 0, 1).tube(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (.24 + .52 * i / 8); return [Math.cos(a) * 2.25, .82, Math.sin(a) * 2.25]; }), .12, 6);
    b.pop();
    const brush = s => part(`brush${s}`, [s * 3.35, y + .95, 1.0], (n, np) => {
      np('#CFF6FF', '#FFFFFF', 0, .7);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; n.tube([[0, 0, 0], [Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0]], [.16, .03], 5); }
    });
    return { brushes: [brush(-1), brush(1)] };
  },

  roni({ b, paint, light, part, half }, y) {
    paint('#241226', '#FF5C96').box(0, y + .14, 0, 4.2, .28, 2.2, { bevel: .08 }).box(0, y + .9, -.35, 1.0, 1.6, .7, { bevel: .15 });
    b.push([0, y + 1.3, 0], [-.1, 0, 0]); // her computer, leaning a little away
    paint('#14060F', '#FF5C96', 2).box(0, 3.25, 0, 9.6, 5.8, .6, { bevel: .25 });
    paint('#2A0D26', '#FF5C96', .6, .45).box(0, 3.25, .32, 8.8, 5.1, .05, { bevel: 0 });
    for (let i = 0; i < 8; i++) light('#FF9CC0', 1).box(-3.22 + i * .92, 2.75, .38, .55, .55, .03, { bevel: 0, rim: false }); // PASSWORD ********
    paint('#FFB3CD', '#FFFFFF', 0, .9).box(-1.4, 4.2, .37, 4.6, .42, .02, { bevel: 0, rim: false });
    paint('#14060F', '#FF5C96', 1.5).box(0, 6.5, .15, 1.5, .75, .85, { bevel: .2 });
    light('#FF5C96', 1.2).box(0, 6.5, .6, .4, .4, .05, { bevel: .1, rim: false });
    b.pop();
    return { // her wall of fire, along the beam
      flames: part('flames', [0, y - .05, .95], (n, np, nl) => {
        nl('#FF5C96', .75);
        for (let x = -half - .3, i = 0; x <= half + .3; x += 1.15, i++) {
          const h = .7 + 1.7 * fract(Math.sin(i * 12.9) * 43758.5);
          n.quad([x - .5, 0, 0], [x + .5, 0, 0], [x + .16, h, 0], [x + .16, h, 0], { n: [0, 0, 1], rim: false });
        }
      }),
    };
  },

  router({ b, paint, lamp }, y) {
    paint('#6656C8', '#D6CCFF').box(0, y + 1.35, 0, 8.6, 2.4, 4.2, { bevel: .6, foot: .75 });
    for (let i = -3; i <= 3; i++) paint('#14102C', '#D6CCFF', 0, 0).box(i * .9, y + 2.57, .3, .35, .04, 2.4, { bevel: 0, rim: false });
    for (const x of [-3.2, 0, 3.2]) {
      paint('#9A8CF0', '#D6CCFF', .8).tube([[x, y + 2.4, -1.3], [x * 1.12, y + 8.1, -1.3]], .2, 7);
      paint('#D6CCFF', '#FFFFFF', 0, 1).tube([[x * 1.12, y + 7.95, -1.3], [x * 1.12, y + 8.3, -1.3], [x * 1.12, y + 8.65, -1.3]], [.05, .45, .05], 10);
    }
    paint('#1A1C48', '#D6CCFF').box(0, y + 1.3, 2.12, 7.8, 1.2, .08, { bevel: .03 });
    for (let i = 0; i < 7; i++) lamp('router', [(i - 3) * 1.05, y + 1.3, 2.3], .22, i);
  },

  cloud({ b, paint, lamp }, y) {
    const puff = (x, at, z, r) => b.tube(ACROSS.map(u => [x + u * r, at, z]), BALL.map(v => v * r), 20);
    paint('#8FB0EC', '#FFFFFF', .7, .24);
    puff(0, y + 4.6, 0, 3.0); puff(-3.1, y + 3.5, .2, 2.1); puff(3.1, y + 3.6, 0, 2.3); puff(-1.3, y + 6.1, -.3, 2.0); puff(1.6, y + 6.0, -.2, 1.9);
    for (const x of [-2.15, 0, 2.15]) { // it is not a cloud: racks full of other people's computers
      paint('#10264A', '#8FE0FF', 1.2).box(x, y + .95, .3, 1.7, 1.9, 1.5, { bevel: .15 });
      for (let i = 0; i < 6; i++) lamp('rack', [x - .5 + (i % 3) * .5, y + .65 + Math.floor(i / 3) * .65, 1.12], .09, i + x);
    }
  },
};

export function createGates(stage, kit, course) {
  const B = globalThis.BABYLON;
  const lamps = [];                        // { gate, kind, at: [x, y, z] in the world, r, n }
  const gates = course.gates.map((g, i) => {
    const tone = TONE[g.kind], node = new B.TransformNode(`sea:gate:${g.id}`, stage.scene);
    node.position.set(g.x, 0, g.z);
    const tools = b => {
      const paint = (face, rim, power = 1, glow = tone.glow) => b.paint(face, rim, { k: tone.k, ek: tone.ek, glow, power });
      const light = (colour, k = 1) => b.paint(colour, '#FFFFFF', { glow: 1.5 * k * tone.k, power: 0, k: .7 });
      return { paint, light };
    };
    const lamp = (kind, [x, y, z], r, n = 0) => lamps.push({ gate: i, kind, at: [g.x + x, y, g.z + z], r, n });
    const b = kit.build(), { paint, light } = tools(b);
    const part = (name, at, make) => { // a piece of its own, which moves
      const pivot = new B.TransformNode(`sea:gate:${g.id}:${name}`, stage.scene);
      pivot.parent = node;
      pivot.position.set(...at);
      const n = kit.build(), own = tools(n);
      make(n, own.paint, own.light);
      n.done(`sea:${g.id}:${name}`, { parent: pivot, cast: false, more: FAR });
      return pivot;
    };

    // the two posts and the beam
    for (const s of [-1, 1]) {
      const x = s * g.half;
      paint('#0E2748', tone.line, 1.6).round(x, 0, 2.1, -.5, .45, 22).round(x, 0, 1.0, .45, 12.2, 14).round(x, 0, 1.45, 12.2, 12.7, 18);
      light(tone.line, 1).tube([[x, .7, 1.03], [x, 12, 1.03]], .1, 5);
      for (const y of [3.4, 7.1, 10.6]) paint('#16395C', tone.line, 1.2).tube(ring(x, y, 0, 1.1, 16), .09, 5);
      lamp('post', [x, 13.95, 0], .42, s);
      for (const y of [2.2, 5.4, 8.8]) lamp('pass', [x + s * .1, y, 1.25], .3, y);
    }
    paint('#0E2748', tone.line, 1.5).box(0, 13.05, 0, 2 * g.half + 3, .75, 1.7, { bevel: .18 });
    light(tone.line, .8).tube([[-g.half + 1, 12.55, .86], [g.half - 1, 12.55, .86]], .08, 5);
    for (const x of [-g.half * .66, -g.half * .33, 0, g.half * .33, g.half * .66]) lamp('pass', [x, 12.35, 1.1], .22, 11 + x * .1);

    const own = MACHINES[g.id]({ b, paint, light, part, lamp, half: g.half }, BASE) ?? {};
    b.done(`sea:${g.id}`, { parent: node, cast: false, more: FAR });

    // the chain over the left half, from the post to a buoy in the middle
    if (g.chain) {
      const from = [-g.half + 1.05, 3.1, 0], to = [-.1, 1.7, 0], n = Math.round((g.half - 1) / .6);
      const at = t => [mix(from[0], to[0], t), mix(from[1], to[1], t) - 2.2 * t * (1 - t), 0];
      own.chain = part('chain', [0, 0, 0], (c, cp) => {
        cp('#333A52', '#FF7A86', 1.3, .05);
        for (let k = 0; k < n; k++) {
          const a = at(k / n), z = at((k + 1) / n), long = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1;
          const dir = [(z[0] - a[0]) / long, (z[1] - a[1]) / long], mid = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2];
          c.tube(Array.from({ length: 11 }, (_, j) => {
            const w = j / 10 * TAU, along = Math.cos(w) * .48, across = Math.sin(w) * .3;
            return k % 2 ? [mid[0] + dir[0] * along, mid[1] + dir[1] * along, across] : [mid[0] + dir[0] * along - dir[1] * across, mid[1] + dir[1] * along + dir[0] * across, 0];
          }), .11, 5);
        }
      });
      paint('#5A1A26', '#FF7A86', 1.4).round(0, 0, 1.1, -.4, .95, 18, { bevel: .15 });
      paint('#2A1018', '#FF7A86', 1.2).tube([[0, .9, 0], [0, 2.3, 0]], [.34, .12], 8);
      lamp('chain', [0, 2.65, 0], .4, 0);
      lamp('chain', [-g.half * .5, at(.5)[1] + .55, .2], .2, 1);
    }
    return { ...g, i, node, ...own, at: -1, shaken: -9, out: 0 };
  });

  const gold = lin('#FFC46B'), pale = lin('#BFD4FF'), red = lin('#FF4A5E'), mint = lin('#8FF5E1'), green = lin('#5CF2A5'), white = lin('#E8F6FF');
  const glow = kit.lights('sea:gate lamps', lamps.map(l => [...l.at, 0, 0, 0, 0, 0]));
  let clock = 0;

  return {
    passed: new Set(),
    pass(id) {
      const g = gates.find(x => x.id === id);
      if (!g || this.passed.has(id)) return false;
      this.passed.add(id);
      g.at = clock;
      return true;
    },
    shake(id) {
      const g = gates.find(x => x.id === id);
      if (g) g.shaken = clock;
    },
    // t: seconds for what turns and flickers; boat: where it is; next: the gate to go through now
    update(dt, t, boat, next) {
      clock += dt;
      for (const g of gates) {
        const near = Math.abs(boat.z - g.z) < 120;
        if (g.head) g.head.rotation.y = Math.max(-1.1, Math.min(1.1, Math.atan2(boat.x - g.x, Math.max(6, boat.z - g.z))));
        if (g.sheet) g.sheet.scaling.z = g.kind === 'dark' ? .2 : .25 + .75 * Math.min(1, fract(t / 4.2) * 2.4);
        if (g.brushes) { g.out += dt * (g.at >= 0 && clock - g.at < 3 ? 14 : g.kind === 'dark' ? .6 : 3.5); g.brushes[0].rotation.z = g.out; g.brushes[1].rotation.z = -g.out; }
        if (g.flames && near) g.flames.scaling.y = 1 + .16 * Math.sin(t * 9.7 + g.i) + .1 * Math.sin(t * 23.3);
        if (g.chain) {
          const k = Math.max(0, 1 - (clock - g.shaken) / 1.4);
          g.chain.position.y = k * k * .5 * Math.sin(clock * 34);
          g.chain.position.z = k * k * .7 * Math.sin(clock * 27);
        }
      }
      lamps.forEach((l, i) => {
        const g = gates[l.gate], since = g.at < 0 ? -1 : clock - g.at;
        let r = l.r, c = g.kind === 'lit' ? gold : g.kind === 'half' ? pale : red, k = g.kind === 'dark' ? .55 : 1, halo = 1;
        if (l.kind === 'post') {
          if (next === g.id) { r *= 1.35 + .35 * Math.sin(t * 5); k = 1.25; }
          else k *= .85 + .15 * Math.sin(t * 2 + g.i);
          if (since >= 0) { c = g.kind === 'lit' ? gold : mint; k = 1.3; }
        } else if (l.kind === 'pass') { // dark until you go through; then they light from the water up
          const up = since < 0 ? 0 : Math.max(0, Math.min(1, since * 2.6 - (l.n > 10 ? .9 : l.n * .1)));
          r *= up * (1 + 1.6 * Math.max(0, 1 - since * 1.6));
          c = g.kind === 'lit' ? gold : mint;
          k = 1.2;
        } else if (l.kind === 'chain') {
          c = red; k = fract(t * 1.25 + l.n * .5) < .5 ? 1.5 : .25;
        } else if (l.kind === 'router') {
          c = g.kind === 'dark' ? red : green;
          k = g.kind === 'half' ? .35 : fract(t * 1.7 + l.n * .37) < (g.kind === 'dark' ? .3 : .75) ? 1.2 : .15;
          halo = .6;
        } else if (l.kind === 'rack') {
          c = g.kind === 'dark' ? red : white;
          k = fract(Math.sin(l.n * 91.7 + Math.floor(t * 3) * 13.1) * 43758.5) < .6 ? (g.kind === 'half' ? .4 : 1) : .1;
          halo = .5;
        }
        glow.set(i, ...l.at, r, c[0] * k, c[1] * k, c[2] * k, halo);
      });
    },
  };
}
