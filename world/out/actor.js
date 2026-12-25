// A body of CAST's on the outside stage: where it stands, what it does, and the few poses that OUT lays over the clips
// (arms round a cake, a finger to a bell, a selfie, lying on the lawn). OUT's file. late() runs after cast.update.
import { floorAt } from '../world/here.js';

export const smooth = k => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const heading = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])); // as the walker's: 0 is north
export const groundAt = (x, z) => { const f = floorAt(x, z, .4); return f?.y ?? 0; };

// a way walked at so many metres a second: → { x, z, yaw, done, moving }
export function along(path, s) {
  let left = Math.max(0, s);
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], d = Math.hypot(bx - ax, bz - az);
    if (left <= d) return { x: ax + ((bx - ax) * left) / d, z: az + ((bz - az) * left) / d, yaw: heading(path[i - 1], path[i]), done: false, moving: s > 0 };
    left -= d;
  }
  const a = path[path.length - 2] ?? path[0], b = path[path.length - 1];
  return { x: b[0], z: b[1], yaw: heading(a, b), done: true, moving: false };
}
export const length = path => path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);

// lazy: the body's file is asked for only at actor.wake(): who is seen late is fetched late
export function createActor(stage, cast, who, { material, height = 1.7, radius = .3, lazy = false } = {}) {
  const B = globalThis.BABYLON;
  const make = () => {
    const one = cast?.make?.(who, { at: [0, 0], y: -20, yaw: 0, material });
    one?.show(false);
    return one;
  };
  let body = lazy ? null : make();
  let holder = null, rest = null, clip = 'idle', speed = null;
  const arms = { L: [0, 0, 0], R: [0, 0, 0] }; // [raised forward, forearm, out to the side], rad
  const posed = { L: false, R: false };         // whether a pose of ours lies on that arm now
  const q = new B.Quaternion(), p = new B.Quaternion(), pinv = new B.Quaternion();
  const actor = {
    who, get body() { return body; }, h: height, r: radius, x: 0, y: -20, z: 0, yaw: 0, shown: false, lie: 0, tilt: 0, hop: 0, flash: null, ring: null,
    gaze: null, face: null, // what it looks at and shows this frame: said to the body once, in before()
    get ready() { return body?.ready ?? Promise.resolve(); },
    wake() { body ??= make(); return actor.ready; },
    get mesh() { return body?.mesh ?? null; },
    get holder() {
      if (holder || !body?.mesh) return holder;
      let n = body.mesh;
      while (n && !n.name.startsWith('body ')) n = n.parent;
      return (holder = n);
    },
    node(name) { return this.holder?.getDescendants(false).find(n => n.name === name) ?? null; },
    put(x, z, yaw = actor.yaw, y = null) {
      Object.assign(actor, { x, z, yaw, y: y ?? groundAt(x, z), shown: true });
    },
    hide() { actor.shown = false; },
    walk(name, at = null) { clip = name; speed = at; },
    arm(side, raise = 0, fore = 0, out = 0) { arms[side] = [raise, fore, out]; },
    both(raise, fore = 0, out = 0) { actor.arm('L', raise, fore, out); actor.arm('R', raise, fore, out); },
    look(x, y, z) { actor.gaze = x === undefined ? null : [x, y, z]; },
    mood(name) { actor.face = name ?? null; },
    nod() { body?.nod(); },
    part(n, on) { body?.part(n, on); },
    // poses of this frame start from nothing
    clear() { arms.L = [0, 0, 0]; arms.R = [0, 0, 0]; actor.lie = 0; actor.tilt = 0; actor.hop = 0; actor.flash = null; actor.ring = null; actor.gaze = null; actor.face = null; },
    before() {
      body?.show(actor.shown);
      if (!actor.shown) return;
      body?.place(actor.x, actor.y + actor.hop, actor.z, actor.yaw);
      body?.clip(clip, speed);
      // said once a frame: a look taken back and given again in one frame would toss the ring head from side to side
      body?.look(...(actor.gaze ?? []));
      body?.mood(actor.face);
    },
    late() {
      const h = actor.holder;
      if (!h || !actor.shown) return;
      if (actor.lie || actor.tilt) {
        h.rotation.x = -Math.PI / 2 * actor.lie;
        h.rotation.z = actor.tilt;
        h.position.y = actor.y + actor.hop + .18 * actor.lie;
      } else h.rotation.x = h.rotation.z = 0;
      if (actor.flash && body.mesh?.metadata?.body) body.mesh.metadata.body.flash.splice(0, 4, ...actor.flash);
      if (actor.ring !== null) ringClip(actor.ring);
      rest ??= captureArms();
      for (const side of ['L', 'R']) {
        const [raise, fore, out] = arms[side], a = rest[side];
        if (!a) continue;
        if (!raise && !fore && !out) {
          if (posed[side]) for (const bone of [a.up, a.fore]) bone?.node.rotationQuaternion.copyFrom(bone.rest); // a clip may not say it
          posed[side] = false;
          continue;
        }
        posed[side] = true;
        turnBody(a.up, -raise, (side === 'L' ? 1 : -1) * out);
        if (a.fore) turnBody(a.fore, -fore, 0);
      }
    },
  };

  // an arm turned in the body's own space: forward about its x axis, out about its z axis, from where it rests
  function turnBody(bone, pitch, roll) {
    B.Quaternion.RotationYawPitchRollToRef(0, pitch, roll, q);
    pinv.copyFrom(bone.parent).conjugateInPlace();
    pinv.multiplyToRef(q, p);
    p.multiplyToRef(bone.parent, q);
    q.multiplyToRef(bone.rest, bone.node.rotationQuaternion);
  }
  function captureArms() {
    const h = actor.holder, out = {};
    const turnOf = n => n.rotationQuaternion ?? B.Quaternion.FromEulerVector(n.rotation);
    for (const side of ['L', 'R']) {
      const make = name => {
        const node = actor.node(`${name}.${side}`);
        if (!node) return null;
        node.rotationQuaternion ??= turnOf(node);
        const parent = B.Quaternion.Identity();
        for (let n = node.parent; n && n !== h; n = n.parent) turnOf(n).multiplyToRef(parent, parent);
        return { node, rest: node.rotationQuaternion.clone(), parent };
      };
      const up = make('upper_arm');
      out[side] = up ? { up, fore: make('forearm') } : null;
    }
    return out;
  }

  // Moti's 'ring', held where the story wants it: 0 to 1 of the clip
  let ringGroup;
  function ringClip(share) {
    if (ringGroup === undefined) {
      const h = actor.holder, inside = n => { for (; n; n = n.parent) if (n === h) return true; return false; };
      ringGroup = stage.scene.animationGroups.find(g => g.name === 'ring' && g.targetedAnimations.some(t => inside(t.target))) ?? null;
    }
    if (!ringGroup) return;
    if (!ringGroup.isStarted) { ringGroup.start(false); ringGroup.pause(); }
    ringGroup.goToFrame(ringGroup.from + Math.max(0, Math.min(1, share)) * (ringGroup.to - ringGroup.from));
  }
  return actor;
}
