// HAT on Thursday (plan.md, M3-7 and M3-10; story-4, 6 and 7; story-5, 7): your own body with your makers' pieces, and a
// hat with its price still on the tag. On the island cast/hat.js is its manners (CAST's); out here it stands where the
// story puts it:
//   - you became friends (hatFriend): a little hat on Moti's phone
//   - it raced you up the Long Stair (hatRival): a bit see-through at the end of the side lane, lifting its hat to you
//   - TWO OF YOU: it comes at nine o'clock (beats/10-window.js takes the picture)
// OUT's file.
//   const hat = createHat(stage, kit, cast)     hat.wake(box of prop_hat) once the garden's files are in
import { instance } from '../view/digital.js';
import { createActor, heading } from './actor.js';
import { PIECES } from './party.js';

export const PRICE = 'FREE*';                    // as CAST writes it on the island: it came with the update
export const STANDS = [-9.3, -76.4];             // the end of the side lane, beyond the low garden wall
export const LOOK = { x: -5.4, y: 2.5, z: -78.4, tx: -9.3, ty: 1.55, tz: -76.4, fov: 38 }; // while its line is up
const ON_HEAD = [0, .465, 0], TAG = { at: [.275, -.142, -.083], normal: [.552, .156, -.819], size: [.15, .108] };

export function createHat(stage, kit, cast) {
  const B = globalThis.BABYLON, { scene } = stage;
  const actor = createActor(stage, cast, 'chr_you', { material: kit.ghost(), height: 2.09, radius: .34, lazy: true });
  let head = null, small = null, worn = false, ghostly = true;

  // the price, painted on the blank tag of the file
  function tag(holder) {
    const [w, h] = TAG.size, paint = new B.DynamicTexture('out price', { width: 256, height: 184 }, scene, true);
    const g = paint.getContext();
    g.fillStyle = '#FFF8E6';
    g.fillRect(0, 0, 256, 184);
    g.strokeStyle = '#8A6A48';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 246, 174);
    g.fillStyle = '#B3271E';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 84px Bahnschrift, "Segoe UI", sans-serif';
    g.fillText(PRICE, 128, 80);
    g.fillStyle = '#2A2433';
    g.font = '600 30px Bahnschrift, "Segoe UI", sans-serif';
    g.fillText('*for now', 128, 148);
    paint.update();
    const mesh = new B.Mesh('out price tag', scene), x = w / 2, y = h / 2;
    Object.assign(new B.VertexData(), { positions: [-x, -y, .006, x, -y, .006, x, y, .006, -x, y, .006], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3] }).applyToMesh(mesh);
    mesh.material = kit.label(paint, 'out price');
    mesh.parent = holder;
    mesh.position.set(...TAG.at);
    const [nx, ny, nz] = TAG.normal;
    mesh.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(Math.atan2(nx, nz), -Math.asin(ny), 0);
    mesh.isPickable = false;
  }

  function hatOf(box, name) {
    const one = instance(stage, box, name);
    for (const mesh of one.holder.getChildMeshes(false)) if (mesh.getTotalVertices()) { mesh.refreshBoundingInfo(); kit.paint(mesh, false); }
    tag(one.holder);
    return one.holder;
  }

  const self = {
    actor,
    get head() { return head; },
    async wake(box) {
      if (!box || head) return;
      await actor.wake();
      head = hatOf(box, 'out hat');
      small = hatOf(box, 'out hat small');
      small.scaling.setAll(.34);
      small.setEnabled(false);
      const node = actor.node('head');
      if (node) head.parent = node;
      head.position.set(...ON_HEAD);
    },
    // once a frame, before the beats: nowhere, unless somebody puts it
    clear() {
      small?.setEnabled(false);
      actor.hide();
      self.lift = 0;
    },
    // your makers' pieces: it is your copy
    wear(made) {
      if (!actor.body) return;
      for (const [part, what] of Object.entries(PIECES)) { const [of, by] = what.split(' '); actor.part(Number(part), made?.[of] === by); }
      worn = true;
    },
    get worn() { return worn; },
    // solid: it is really here (TWO OF YOU), else a bit see-through
    solid(on) {
      if (!actor.mesh || ghostly === !on) return;
      actor.mesh.material = on ? kit.robot() : kit.ghost();
      ghostly = !on;
    },
    // at the end of the side lane, facing you, lifting its hat when you look for it
    stand(you, t, wave) {
      self.solid(false);
      const [x, z] = STANDS;
      actor.put(x, z, heading([x, z], [you.x, you.z]));
      actor.walk('idle');
      self.lift = wave ? Math.max(0, Math.sin(t * 1.9)) ** .5 : 0;
      actor.arm('R', 2.8 * self.lift, .7 * self.lift, -.3 * self.lift);
      actor.look(you.x, 1.8, you.z);
    },
    lift: 0,
    // after the bodies have moved: the hat goes up with the hand
    late() {
      if (!head) return;
      head.position.set(ON_HEAD[0], ON_HEAD[1] + .13 * self.lift, ON_HEAD[2] + .08 * self.lift);
      head.rotation.x = .3 * self.lift;
      head.rotation.z = .32 * self.lift;
    },
    // the phone has a hat on
    onPhone(x, y, z, yaw) {
      if (!small) return;
      small.position.set(x, y, z);
      small.rotation.set(0, yaw, .12);
      small.setEnabled(true);
    },
  };
  return self;
}
