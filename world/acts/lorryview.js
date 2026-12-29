// The lorry of the activity 'chase' (acts/chase.js) as it is seen: the art (assets/prop_lorry.glb and prop_battery.glb,
// art-src/world/prop_lorry.py), the words on their blank labels and on the board, and the battery that floats out of the
// back. ACTS' file: the picture of chase.js, on its own because only a picture may use the engine.
//   createLorry(ctx) → { put(x, y, z, yaw, pitch, speed), open(), show(k), dispose() }
import { SAY } from './shared.js';
import { bodyMaterial, instance, loadBox } from '../view/digital.js';
import { sign, write } from '../view/text.js';

// words on a blank of the art: a picture that hangs on its anchor → a function that takes it away
function label(ctx, node, { width, height, lines, colour, turn = 0, back = false, off = 0 }) {
  const B = globalThis.BABYLON, w = 512, h = Math.max(64, Math.round((w * height) / width)), paper = sign(ctx.stage, w, h);
  paper.draw(g => {
    const size = Math.min((h / lines.length) * 0.86, w / 7);
    lines.forEach((text, i) => write(g, text, w / 2, (h * (i + 0.5)) / lines.length + size * 0.36, { size, weight: 700, colour, align: 'center', most: w * 0.95 }));
  });
  const X = width / 2, Y = height / 2, k = back ? -1 : 1;
  const mesh = ctx.kit.picture('chase words', [{ p: [[-X * k, -Y, 0], [X * k, -Y, 0], [X * k, Y, 0], [-X * k, Y, 0]], n: [0, 0, k] }], paper.texture,
    { glass: false, level: 1, blend: B.Constants.ALPHA_COMBINE, parent: node });
  mesh.rotation.y = turn;
  mesh.position.z = off;
  return () => {
    mesh.material.dispose();
    paper.texture.dispose();
    mesh.dispose();
  };
}

// both clips of the model move all its bones: each keeps only its own, or the wheels' clip would hold the door shut
const only = (group, keeps) => {
  const list = group?.targetedAnimations ?? [];
  for (let i = list.length - 1; i >= 0; i--) if (!keeps(list[i].target.name)) list.splice(i, 1);
};

// the lorry and the battery in it. They come a moment after the step begins; nothing waits for them
export function createLorry(ctx) {
  const stage = ctx.stage;
  let lorry = null, battery = null, gone = false, opened = false, out = 0;
  const words = [];
  const dress = one => one.holder.getChildMeshes(false).forEach(mesh => {
    if (!mesh.getTotalVertices()) return;
    mesh.material = bodyMaterial(stage);
    mesh.alwaysSelectAsActiveMesh = true; // longer than a body: its box would cut it off
  });
  function ready([big, small]) {
    if (gone) return;
    lorry = instance(stage, big, 'chase lorry');
    battery = instance(stage, small, 'chase battery');
    dress(lorry);
    dress(battery);
    battery.holder.parent = lorry.holder;
    battery.holder.scaling.setAll(2);
    battery.holder.rotation.y = Math.PI; // its label to the back, where you are
    battery.holder.setEnabled(false);
    const on = (name, options) => { const node = lorry.node(name); if (node && ctx.kit?.picture) words.push(label(ctx, node, options)); };
    on('at_sign', { width: 1.65, height: 0.36, lines: [SAY.sign], colour: '#7A0642' });
    on('at_sign', { width: 1.65, height: 0.36, lines: [SAY.sign], colour: '#7A0642', back: true, off: -0.13 });
    on('at_label', { width: 0.6, height: 0.34, lines: SAY.levi, colour: '#2E1A2A', back: true, turn: -0.14, off: -0.02 });
    on('at_old', { width: 0.5, height: 0.27, lines: SAY.lost, colour: '#3A3426', back: true, turn: 0.3, off: -0.02 });
    const own = battery.node('at_label');
    if (own && ctx.kit?.picture) words.push(label(ctx, own, { width: 0.32, height: 0.14, lines: [SAY.forLevi], colour: '#2E1A2A', off: 0.012 }));
    only(lorry.groups.drive, bone => bone !== 'door');
    only(lorry.groups.open, bone => bone === 'door');
    lorry.groups.drive?.start(true);
    if (opened) lorry.groups.open?.start(false);
  }
  if (stage?.scene && globalThis.BABYLON) {
    Promise.all([loadBox(stage.scene, 'prop_lorry'), loadBox(stage.scene, 'prop_battery')]).then(ready)
      .catch(e => console.warn(`chase: the lorry did not come (${e?.message ?? e})`));
  }
  return {
    put(x, y, z, yaw, pitch, speed) {
      if (!lorry) return;
      lorry.holder.position.set(x, y, z);
      lorry.holder.rotation.set(-pitch, yaw, 0);
      const drive = lorry.groups.drive;
      if (drive) drive.speedRatio = Math.max(0.001, speed / 5.8);
    },
    open() {
      opened = true;
      lorry?.groups.open?.start(false);
    },
    // the battery floats out of the back, turning: 0 to 1
    show(k) {
      if (!battery) return;
      out = k;
      battery.holder.setEnabled(k > 0);
      battery.holder.position.set(0.28, 1.6 + 1.3 * k + 0.08 * Math.sin(k * 20), -2.5 - 2.4 * k);
      battery.holder.rotation.y = Math.PI + Math.sin(out * 5) * 0.5;
    },
    dispose() {
      gone = true;
      words.forEach(off => off());
      battery?.dispose();
      lorry?.dispose();
    },
  };
}
