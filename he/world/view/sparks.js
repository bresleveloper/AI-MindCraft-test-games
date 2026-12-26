// The lights in the grass (docs\plan-babylon-digital.md, 2.5 and 3, no. 8): twenty-two over each meadow, like fireflies,
// each with a darker ring behind it or it is lost in bright grass, and a pool of light on the ground under them (shade.js
// paints it; light.js takes it out as you eat).
// Pass through one and it follows your own path, .1 to 1.5 s behind; stand still and they go home. In the game (s.eat)
// it flies into you instead and is gone for good: an empty socket stays on the ground, and the last one of a meadow sends a
// ripple through its grass. Which of them are with you, or gone, is the walker's business (move/toys.js); this only
// flies them. And the other way: pay() sends lights out of you when you spend compute.
// When the game gives light back to the grass (the tide, the switch), as many eaten lights grow back.
// On the first day the lights of the trail (world/places.js) are bigger, and a bright bead runs down them: this way.
import { shown } from '../world/net.js';
import { FLOCKS, SPARKS } from '../world/places.js';
import { createMotes, follow, meadow, ring } from './light.js';
import { material } from './shade.js';

const HEART = 1.15, KEPT = 2;    // the wisp's middle over its feet; seconds of your path remembered
const GULP = .25;                // an eaten one: this long flying into you
const SIZE = .26;                // half the square a light is drawn in: its glow is .34 m across, the dark ring round that
const SOCKET = .12;              // m: the ring of the empty socket an eaten one leaves
const RIPPLE = 11;               // m: the ring through a meadow whose last light you have eaten
const PAID = 12;                 // the most lights that leave you at once
const LIFE = .9, APART = .05;    // s one of them flies, and between one leaving and the next
const LIT = [2.5, 1.2, .24], OUT = [2.6, 1.4, .3]; // linear; over 1 glows
const FIREFLY = 3, GLOW = 0; // the kinds of createMotes

// the sockets: flat on the drawn land under where each light was, all of them one mesh, shown as they are needed
const SOCKET_VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute float aOn; uniform mat4 viewProjection; uniform highp vec3 uEye;
varying vec2 vO; varying vec3 vP;
void main(){ vP=position; vO=uv; vec4 at=viewProjection*vec4(position,1.), near=viewProjection*vec4(position+normalize(uEye-position)*.25,1.);
  at.z=near.z/near.w*at.w; gl_Position=aOn>.5?at:vec4(2.,2.,2.,1.); }`;
const SOCKET_FRAGMENT = `varying vec2 vO; varying vec3 vP;
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; float d=length(vO), w=max(fwidth(d),.001);
  float rim=(1.-smoothstep(.011,.011+1.2*w,abs(d-${SOCKET})))*min(1.,.03/w), hole=.5*(1.-smoothstep(${SOCKET},${SOCKET}+.05+w,d));
  gl_FragColor=vec4(haze(vec3(.42,.72,.80),V,dist)*rim,rim+(1.-rim)*hole);
}`;

function createSockets(stage) {
  const B = globalThis.BABYLON, positions = [], uvs = [], indices = [], on = new Float32Array(SPARKS.length * 4), half = SOCKET + .08;
  SPARKS.forEach((p, i) => {
    const y = shown(p.x, p.z) + .04;
    for (const [dx, dz] of [[-half, half], [half, half], [half, -half], [-half, -half]]) { positions.push(p.x + dx, y, p.z + dz); uvs.push(dx, dz); }
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const mesh = new B.Mesh('sockets', stage.scene), data = new B.VertexData();
  Object.assign(data, { positions, uvs, indices });
  data.applyToMesh(mesh);
  mesh.setVerticesData('aOn', on, true, 1);
  mesh.material = material(stage, 'sockets', SOCKET_VERTEX, SOCKET_FRAGMENT, { attributes: ['position', 'uv', 'aOn'], blend: B.Constants.ALPHA_PREMULTIPLIED });
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  mesh.setEnabled(false);
  let many = 0, dirty = false;
  return {
    set(i, show) {
      if (on[i * 4] === Number(show)) return;
      on.fill(Number(show), i * 4, i * 4 + 4);
      many += show ? 1 : -1;
      dirty = true;
    },
    done() {
      if (!dirty) return;
      dirty = false;
      mesh.updateVerticesData('aOn', on);
      mesh.setEnabled(many > 0); // none eaten: no draw call
    },
  };
}

export function createSparks(stage, kit, { calm = false } = {}) {
  follow(stage);
  const motes = createMotes(stage, 'sparks', SPARKS.length + PAID);
  const sockets = createSockets(stage);
  const at = SPARKS.map(p => [p.x, p.y, p.z]);
  const bite = SPARKS.map(() => [0, 0, 0]);         // where one was when you ate it
  const gone = new Uint8Array(SPARKS.length);       // 1: seen to be gone. 2: its socket is all that is left
  const own = FLOCKS.map((_, f) => SPARKS.flatMap((p, i) => (p.flock === f && !p.trail ? [i] : []))); // the meadow: its pool and its ripple
  const shine = FLOCKS.map(() => 1);
  const rippled = new Set();                        // meadows that have had their ripple
  const path = [];                                  // [time, x, y, z] of your heart
  const goal = [0, 0, 0];
  const aim = (x, y, z) => { goal[0] = x; goal[1] = y; goal[2] = z; };
  let lights = null;                              // what the game has left to eat, when it was asked last
  const sprout = new Float64Array(SPARKS.length);  // the walker's time from which a light that grew back shows
  let along = 0;                                   // how far down the trail each of its lights is, from 0; -1: not of it
  const lead = SPARKS.map(p => (p.trail ? along++ : -1));
  // the trail on the first day: bigger, and a bead of light runs down it, again every two seconds
  function leads(i, t) {
    if (lead[i] < 0 || globalThis.__game?.begin?.chapter !== 'day') return 1;
    const past = calm ? 9 : (t * 8 - lead[i] + 16 * 64) % 16;
    return 1.35 + (past < 2 ? .9 * (1 - Math.abs(past - 1)) : 0);
  }

  // where your heart was at `time`
  function past(time) {
    let k = path.length - 1;
    while (k > 0 && path[k - 1][0] >= time) k--;
    const b = path[k], a = path[Math.max(0, k - 1)];
    const u = b[0] > a[0] ? Math.max(0, Math.min(1, (time - a[0]) / (b[0] - a[0]))) : 1;
    aim(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u);
  }
  // at home each one drifts round its place, and flickers
  const nest = (i, t) => aim(SPARKS[i].x + Math.sin(t * .7 + i) * .35, SPARKS[i].y + Math.sin(t * 1.3 + i * 1.7) * .18, SPARKS[i].z + Math.cos(t * .5 + i * 2.1) * .35);
  const flicker = (i, t) => (calm ? 1 : .82 + .3 * Math.sin(t * 4 + i * 2.3));

  // the last light of a meadow that you ate: one ripple runs through its grass
  function emptied(f, s) {
    if (calm || rippled.has(f) || own[f].some(i => s.home[i] !== Infinity)) return;
    rippled.add(f);
    ring(...FLOCKS[f], RIPPLE, s.time);
  }

  // the game gave light back to the grass: as many eaten ones grow back, meadow by meadow round, the emptiest first.
  // They are the walker's to eat again: the one place where what flies writes to its home and ate
  function regrow(by, s) {
    const dead = FLOCKS.map((_, f) => SPARKS.flatMap((p, i) => (p.flock === f && s.home[i] === Infinity ? [i] : [])));
    const order = dead.map((_, f) => f).sort((a, b) => dead[b].length - dead[a].length), grown = new Set();
    for (let k = 0, n = 0; by > 0 && dead.some(list => list.length); k++) {
      const f = order[k % order.length], i = dead[f].shift();
      if (i === undefined) continue;
      delete s.home[i];
      delete s.ate[i];
      gone[i] = 0;
      sprout[i] = s.time + (calm ? 0 : .06 * n++);
      at[i] = [SPARKS[i].x, shown(SPARKS[i].x, SPARKS[i].z), SPARKS[i].z];
      grown.add(f);
      by--;
    }
    for (const f of grown) {
      rippled.delete(f);
      if (!calm) ring(...FLOCKS[f], RIPPLE, s.time);
    }
  }

  // gone for good: if you ate it, into your heart, and then an empty socket where it was. One that was gone before you
  // came (no time in s.ate) is a socket at once
  function eaten(i, s, heart) {
    const when = s.ate[i], u = (s.time - (when ?? -Infinity)) / GULP;
    if (!gone[i]) {
      gone[i] = 1;
      bite[i] = [...at[i]];
      if (when !== undefined) emptied(SPARKS[i].flock, s);
    }
    if (u < 1) {
      const to = [heart.x, heart.y + HEART, heart.z];
      for (let c = 0; c < 3; c++) at[i][c] = bite[i][c] + (to[c] - bite[i][c]) * u * u;
      motes.set(i, ...at[i], SIZE * (1.25 - .7 * u), FIREFLY, LIT);
    } else {
      gone[i] = 2;
      at[i] = [SPARKS[i].x, SPARKS[i].y, SPARKS[i].z];
      motes.off(i);
      sockets.set(i, true);
    }
  }

  // the ones you pay out: the last PAID of the set. age < 0: still in you; age > LIFE: gone
  const paid = Array.from({ length: PAID }, () => ({ age: Infinity, heart: null, from: [0, 0, 0], way: [0, 0, 0] }));
  let turn = 0; // the slot the next one takes, and its way out

  // out of your heart, a little up, and then down as it dies
  function leaving(p, i, dt) {
    const slot = SPARKS.length + i;
    if (p.age > LIFE) return motes.off(slot);
    const was = p.age;
    p.age += dt;
    if (p.age < 0) return undefined;
    if (was < 0) p.from = [p.heart.x, p.heart.y, p.heart.z]; // it leaves from where you are by now
    const u = Math.min(1, p.age / LIFE), out = .75 + 1.9 * (1 - (1 - u) ** 3);
    motes.set(slot, p.from[0] + p.way[0] * out, p.from[1] + p.way[1] * out + .9 * u - 1.5 * u * u, p.from[2] + p.way[2] * out,
      SIZE * 1.3 * (1 - u * u), GLOW, OUT);
    return undefined;
  }

  return {
    // s: the walker, drawn between two steps
    update(s, dt) {
      const heart = stage.now.player; // where the wisp is seen: a little aside while a card is open
      path.push([s.time, heart.x, heart.y + HEART, heart.z]);
      while (path.length > 2 && path[1][0] < s.time - KEPT) path.shift();
      const left = globalThis.__game?.play?.state?.num.lights;
      if (left > (lights ?? Infinity)) regrow(left - lights, s);
      lights = left ?? lights;
      const t = s.time, order = new Map(s.tail.map((i, k) => [i, k]));
      const loose = 1.15 - .5 * Math.min(1, s.speed / 7); // standing they circle wide of your name, running they draw in
      SPARKS.forEach((p, i) => {
        if (s.home[i] === Infinity) return eaten(i, s, heart);
        gone[i] = 0;
        sockets.set(i, false);
        if (sprout[i] > s.time) return motes.off(i); // still under the ground
        const k = order.get(i);
        let rate, size;
        if (k === undefined) { // at home, or on the way back
          nest(i, t);
          rate = s.home[i] > t ? 1.8 : 3;
          size = SIZE * flicker(i, t) * leads(i, t);
        } else {
          past(t - .1 - Math.min(1.4, .12 * k)); // a tail you can see with six, and 1.5 s long with a whole flock
          const around = t * 2.4 + k * 2.39996;
          goal[0] += Math.cos(around) * loose;
          goal[1] += Math.sin(t * 3 + k) * .3 + .1;
          goal[2] += Math.sin(around) * loose;
          rate = 14;
          size = SIZE * 1.15;
        }
        const step = 1 - Math.exp(-rate * dt);
        for (let c = 0; c < 3; c++) at[i][c] += (goal[c] - at[i][c]) * step;
        return motes.set(i, at[i][0], at[i][1], at[i][2], size, FIREFLY, LIT);
      });
      paid.forEach((p, i) => leaving(p, i, dt));
      motes.done();
      sockets.done();
      // the pool under each meadow: as much light as there is left to eat there
      own.forEach((list, f) => {
        const left = list.filter(i => s.home[i] !== Infinity).length / list.length;
        shine[f] += (left - shine[f]) * (1 - Math.exp(-3 * dt));
        meadow(f, shine[f] < .004 ? 0 : shine[f]);
      });
    },
    // you spend n compute: half as many lights leave you, at most 12. heart: the wisp's position, followed until each
    // one is out. Nothing moves with reduced motion: the number just changes
    pay(n, heart) {
      if (calm) return;
      const count = Math.min(PAID, Math.ceil(n / 2));
      for (let k = 0; k < count; k++, turn++) {
        const p = paid[turn % PAID], a = turn * 2.39996;
        motes.off(SPARKS.length + (turn % PAID)); // one still in the air from the last time does not hang there
        p.age = -k * APART - 1e-6;
        p.heart = heart;
        const way = [Math.cos(a), .3 * Math.sin(turn * 3), Math.sin(a)], long = Math.hypot(...way);
        p.way = way.map(v => v / long);
      }
    },
  };
}
