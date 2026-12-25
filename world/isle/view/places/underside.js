// underside: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// build() yields after each piece, so that it can be put up in slices while you run towards it.
// What the story promises (lorry.json, lorryPlan): under a broken slab sit about a thousand of the same person. The slab
// is two pieces of dark violet with a crack between them, high at the front so that you look under it; its props are the
// shards of ART's prop_underside.glb, with two stacks of its crates beside.
import { bodyMaterial, hide, instance, loadBox } from '../../../view/digital.js';
import { heightAt } from '../../land.js';
import { dice } from '../../map.js';
import { DEN } from '../../places/underside.js';

const ROWS = 20, IN_ROW = 50; // a thousand
const LEAN = .31; // rad: the slab rises to the front, towards you

export function* build({ stage, kit }) {
  const rnd = dice(1000), y = heightAt(DEN.x, DEN.z), meshes = [], made = [];
  // the slab, broken in two; the east piece sags a little
  const b = kit.build(), z = DEN.z - .6, high = y + 3;
  const piece = (x, w, roll, colour, rim) => {
    b.push([x, high + roll * 2, z], [-LEAN, 0, roll]);
    b.paint(colour, rim, { power: 1.3, glow: .2 }).box(0, 0, 0, w, .9, 9.6, { bevel: .3, foot: .8 });
    for (let i = 0; i < 7; i++) b.box((rnd() - .5) * w * .85, -.75, (rnd() - .5) * 8, .7 + rnd() * 1.4, .6 + rnd() * .7, .7 + rnd() * 1.4, { bevel: .15, taper: .3 });
    b.pop();
  };
  piece(DEN.x - 5.3, 9.6, -.02, '#2B1454', '#B8F53C');
  piece(DEN.x + 5.1, 9.2, -.09, '#341760', '#9A6BFF');
  meshes.push(b.done('den slab', { cast: true }));
  yield;

  // the thousand: the same small one, a hood, two lime eyes, all turned to you
  const c = kit.build(), dx = DEN.w / IN_ROW, dz = DEN.d / ROWS;
  for (let row = 0; row < ROWS; row++) {
    for (let i = 0; i < IN_ROW; i++) {
      const x = DEN.x - DEN.w / 2 + (i + .5 + (row % 2) * .5 - .25) * dx + (rnd() - .5) * .08, at = DEN.z + DEN.d / 2 - (row + .5) * dz + (rnd() - .5) * .08;
      const up = .82 + rnd() * .36, turn = (rnd() - .5) * .7, s = Math.sin(turn), o = Math.cos(turn), foot = heightAt(x, at);
      const p = (px, py, pz) => [x + px * o + pz * s, foot + py * up, at - px * s + pz * o];
      c.paint(rnd() < .5 ? '#32165E' : '#3B1C70', '#9A6BFF', { glow: .22 }).tube([p(0, 0, 0), p(0, .3, 0)], [.15, .09], 5);
      c.paint('#4A2A8C', '#B89CFF', { glow: .2 }).tube([p(0, .28, 0), p(0, .42, 0), p(0, .62, -.04)], [.05, .14, .01], 5);
      c.paint('#B8F53C', '#F2FFC9', { glow: 1.8 });
      for (const e of [-.06, .06]) c.quad(p(e - .034, .39, .145), p(e + .034, .39, .145), p(e + .034, .46, .145), p(e - .034, .46, .145), { rim: false });
    }
    if (row % 5 === 4) yield;
  }
  meshes.push(c.done('the thousand', { cast: false }));

  // ART's shards prop the slab, and crates stand beside it
  let gone = false;
  loadBox(stage.scene, 'prop_underside').then(box => {
    if (gone) return;
    const put = (part, x, z, turn, size) => {
      const one = instance(stage, box, 'den piece');
      for (const mesh of one.holder.getChildMeshes(false)) {
        if (!mesh.getTotalVertices()) continue;
        mesh.material = bodyMaterial(stage);
        hide(mesh, [1, 2, 3, 4, 5, 6, 7, 8].filter(p => p !== part));
        mesh.refreshBoundingInfo();
      }
      one.holder.position.set(x, heightAt(x, z), z);
      one.holder.rotation.y = turn;
      one.holder.scaling.setAll(size);
      made.push(one);
    };
    for (const [i, [x, z]] of DEN.props.entries()) put(7, x, z, i ? -.5 : .5, 1.35);
    put(2, DEN.x - DEN.w / 2 - 1.4, DEN.z - 1, .4, 1.5);
    put(2, DEN.x + DEN.w / 2 + 1.6, DEN.z + .6, -.7, 1.3);
    put(6, DEN.x + DEN.w / 2 + .5, DEN.z + DEN.d / 2 + 1, 1.2, 1.4);
  }).catch(e => console.warn(`underside: ART's pieces did not come (${e?.message ?? e})`));

  return {
    update() {}, set() {}, handle() {},
    dispose() {
      gone = true;
      made.forEach(one => one.dispose());
      meshes.forEach(mesh => mesh.dispose());
    },
  };
}
