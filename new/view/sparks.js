// Sparks: small lights in flocks. Pass through one and it follows your own path, .1 to 1.5 s behind; stand still and
// they go home. In the game (s.eat) it flies into you instead, is gone, and grows back where it was.
// Which of them are with you is the walker's business (move/toys.js); this only flies them.
// And the other way: pay() sends lights out of you when you spend compute.
import * as THREE from 'three';
import { REGROW } from '../move/toys.js';
import { SPARKS } from '../world/places.js';
import { col } from './light.js';

const HEART = 1.15, KEPT = 2; // seconds of your path remembered
const GULP = 0.25, SPROUT = 1; // an eaten one: this long flying into you, and this long growing back at the end
const PAID = 12;               // the most lights that leave you at once
const LIFE = 0.9, APART = 0.05; // s one of them flies, and between one leaving and the next

export function createSparks(scene, { calm = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.062, 1),
    new THREE.MeshBasicMaterial({ color: col('#FFD48A').multiplyScalar(2.1) }), SPARKS.length + PAID);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const at = SPARKS.map(p => new THREE.Vector3(p.x, p.y, p.z));
  const bite = SPARKS.map(() => ({ until: 0, from: new THREE.Vector3() })); // where one was when you ate it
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

  // an eaten one: into your heart, then nothing, then back in its place and growing
  function eaten(i, s) {
    const left = s.home[i] - s.time, u = (REGROW - left) / GULP;
    if (u < 1) {
      const b = bite[i];
      if (b.until !== s.home[i]) { b.until = s.home[i]; b.from.copy(at[i]); }
      at[i].lerpVectors(b.from, goal.set(s.x, s.y + HEART, s.z), u * u);
      put(i, 1.2 - 0.8 * u);
    } else {
      at[i].copy(nest(i, s.time));
      put(i, flicker(i, s.time) * Math.max(0, 1 - left / SPROUT));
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
        if (s.eat && s.home[i] > t) return eaten(i, s);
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
