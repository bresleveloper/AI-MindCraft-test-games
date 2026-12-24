// Sparks: small lights in flocks. Pass through one and it follows your own path, .1 to 1.5 s behind; stand still and
// they go home. In the game (s.eat) it flies into you instead and is gone for good: a cold dot stays in its place, and
// the last one of a meadow sends a ripple through its grass. Which of them are with you, or gone, is the walker's
// business (move/toys.js); this only flies them. And the other way: pay() sends lights out of you when you spend compute.
import * as THREE from 'three';
import { heightAt } from '../world/land.js';
import { FLOCKS, SPARKS } from '../world/places.js';
import { col, mat, ring } from './light.js';

const HEART = 1.15, KEPT = 2; // seconds of your path remembered
const GULP = 0.25;             // an eaten one: this long flying into you
const DOT = 1.05;              // and then a cold dot in its place, this share of a light's size. With no glow round it,
                               // it still looks about half as big as a light
const RIPPLE = 11;             // m: the ring through a meadow whose last light you have eaten
const POOL = 9;                // m: the pool of light a full meadow lies in
const PAID = 12;               // the most lights that leave you at once
const LIFE = 0.9, APART = 0.05; // s one of them flies, and between one leaving and the next

export function createSparks(scene, { calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.062, 1), new THREE.MeshBasicMaterial(), SPARKS.length + PAID);
  mesh.frustumCulled = false;
  scene.add(mesh);
  // a colour for each: a light glows (over 1), a cold dot does not. Dark slate: a paler one is lost on the lit ground
  const lit = col('#FFD48A').multiplyScalar(2.1), cold = col('#2C3A68');
  for (let i = 0; i < SPARKS.length + PAID; i++) mesh.setColorAt(i, lit);
  // the ground under a meadow, warm for as long as there is light over it. What you have emptied is dark, and stays so
  const pools = FLOCKS.map(([x, z], f) => {
    const g = new THREE.PlaneGeometry(POOL * 2, POOL * 2, 24, 24).rotateX(-Math.PI / 2).translate(x, 0, z), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) + 0.09);
    const lit = { value: 1 };
    const pool = new THREE.Mesh(g, mat('varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv*2.-1.; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      'varying vec2 vUv; varying vec3 vP; uniform float uLit; void main(){ float d=length(vUv), far=distance(vP,cameraPosition); gl_FragColor=vec4(GOLD*uLit*pow(max(0.,1.-d),1.4)*.95*exp(-far/260.),1.); }',
      { uLit: lit }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    scene.add(pool);
    const own = SPARKS.map((s, i) => [s, i]).filter(([s]) => s.flock === f).map(([, i]) => i);
    return { lit, own, pool };
  });
  const at = SPARKS.map(p => new THREE.Vector3(p.x, p.y, p.z));
  const bite = SPARKS.map(() => new THREE.Vector3()); // where one was when you ate it
  const gone = new Uint8Array(SPARKS.length);         // 1: seen to be gone. 2: it lies there as a cold dot
  const rippled = new Set();                          // meadows that have had their ripple
  const goal = new THREE.Vector3(), m = new THREE.Matrix4();
  const path = []; // [time, x, y, z] of your heart

  // where your heart was at `time`
  const past = time => {
    let k = path.length - 1;
    while (k > 0 && path[k - 1][0] >= time) k--;
    const b = path[k], a = path[Math.max(0, k - 1)];
    const u = b[0] > a[0] ? Math.max(0, Math.min(1, (time - a[0]) / (b[0] - a[0]))) : 1;
    return goal.set(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u);
  };

  const put = (i, size) => mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(at[i]));

  // the ones you pay out: the last PAID of the mesh. age < 0: still in you; age > LIFE: gone
  const paid = Array.from({ length: PAID }, () => ({ age: Infinity, heart: null, from: new THREE.Vector3(), way: new THREE.Vector3() }));
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  let turn = 0; // the slot the next one takes, and its way out
  paid.forEach((_, i) => mesh.setMatrixAt(SPARKS.length + i, none));

  // out of your heart, a little up, and then down as it dies
  function leaving(p, i, dt) {
    if (p.age > LIFE) return;
    const was = p.age;
    p.age += dt;
    if (p.age < 0) return;
    if (was < 0) p.from.copy(p.heart); // it leaves from where you are by now
    const u = Math.min(1, p.age / LIFE), size = 2.2 * (1 - u * u);
    goal.copy(p.way).multiplyScalar(0.75 + 1.9 * (1 - (1 - u) ** 3)).add(p.from).y += 0.9 * u - 1.5 * u * u;
    mesh.setMatrixAt(SPARKS.length + i, m.makeScale(size, size, size).setPosition(goal));
  }

  // at home each one drifts round its place, and flickers
  const nest = (i, t) => goal.set(SPARKS[i].x + Math.sin(t * 0.7 + i) * 0.35, SPARKS[i].y + Math.sin(t * 1.3 + i * 1.7) * 0.18, SPARKS[i].z + Math.cos(t * 0.5 + i * 2.1) * 0.35);
  const flicker = (i, t) => 0.85 + 0.25 * Math.sin(t * 4 + i * 2.3);

  // the last light of a meadow that you ate: one ripple runs through its grass
  function emptied(f, s) {
    if (calm || rippled.has(f) || SPARKS.some((p, i) => p.flock === f && s.home[i] !== Infinity)) return;
    rippled.add(f);
    ring(...FLOCKS[f], RIPPLE);
  }

  // gone for good: if you ate it, into your heart, and then a cold dot in its place. One that was gone before you came
  // (no time in s.ate) is cold at once
  function eaten(i, s) {
    const when = s.ate[i], u = (s.time - (when ?? -Infinity)) / GULP;
    if (!gone[i]) {
      gone[i] = 1;
      bite[i].copy(at[i]);
      if (when !== undefined) emptied(SPARKS[i].flock, s);
    }
    if (u < 1) {
      at[i].lerpVectors(bite[i], goal.set(s.x, s.y + HEART, s.z), u * u);
      put(i, 1.2 - 0.8 * u);
    } else if (gone[i] === 1) {
      gone[i] = 2;
      at[i].set(SPARKS[i].x, SPARKS[i].y, SPARKS[i].z);
      put(i, DOT);
      mesh.setColorAt(i, cold);
      mesh.instanceColor.needsUpdate = true;
    }
  }

  return {
    // s: the walker, drawn between two steps
    update(s, dt) {
      path.push([s.time, s.x, s.y + HEART, s.z]);
      while (path.length > 2 && path[1][0] < s.time - KEPT) path.shift();
      const t = s.time, order = new Map(s.tail.map((i, k) => [i, k]));
      const loose = 1.15 - 0.5 * Math.min(1, s.speed / 7); // standing they circle wide of your name, running they draw in
      SPARKS.forEach((p, i) => {
        if (s.home[i] === Infinity) return eaten(i, s);
        const k = order.get(i);
        let rate, size;
        if (k === undefined) { // at home, or on the way back
          nest(i, t);
          rate = s.home[i] > t ? 1.8 : 3;
          size = flicker(i, t);
        } else {
          past(t - 0.1 - Math.min(1.4, 0.12 * k)); // a tail you can see with six, and 1.5 s long with a whole flock
          const turn = t * 2.4 + k * 2.39996;
          goal.x += Math.cos(turn) * loose;
          goal.y += Math.sin(t * 3 + k) * 0.3 + 0.1;
          goal.z += Math.sin(turn) * loose;
          rate = 14;
          size = 1.2;
        }
        at[i].lerp(goal, 1 - Math.exp(-rate * dt));
        put(i, size);
      });
      paid.forEach((p, i) => leaving(p, i, dt));
      mesh.instanceMatrix.needsUpdate = true;
      for (const { lit, own, pool } of pools) {
        const left = own.filter(i => s.home[i] !== Infinity).length / own.length;
        lit.value += (left * (0.92 + 0.08 * Math.sin(t * 1.1 + own[0])) - lit.value) * (1 - Math.exp(-3 * dt));
        pool.visible = lit.value > 0.004;
      }
    },
    // you spend n compute: half as many lights leave you, at most 12. heart: the wisp's position, followed until each
    // one is out. Nothing moves with reduced motion: the number just changes
    pay(n, heart) {
      if (calm) return;
      const count = Math.min(PAID, Math.ceil(n / 2));
      for (let k = 0; k < count; k++, turn++) {
        const p = paid[turn % PAID], a = turn * 2.39996;
        mesh.setMatrixAt(SPARKS.length + turn % PAID, none); // one still in the air from the last time does not hang there
        p.age = -k * APART - 1e-6;
        p.heart = heart;
        p.way.set(Math.cos(a), 0.3 * Math.sin(turn * 3), Math.sin(a)).normalize();
      }
    },
    // a still for ?shot=: these sparks at these places
    still(list) {
      list.forEach(([x, y, z], i) => at[i].set(x, y, z));
      SPARKS.forEach((_, i) => put(i, i < list.length ? 1.2 : 1));
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
