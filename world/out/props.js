// The few things that move outside: the cake and Roni's second one, a slice, Moti's phone, Mr. Levi's scooter and the
// bus. OUT's file. None of them throws into the shadow map (it is drawn once): they get long shades like the people.
import { instance } from '../view/digital.js';
import { lin } from '../view/shade.js';

export function createProps(stage, kit, boxes, anchors) {
  const B = globalThis.BABYLON, { scene } = stage;
  const still = (box, name) => {
    const one = instance(stage, box, name);
    for (const mesh of one.holder.getChildMeshes(false)) if (mesh.getTotalVertices()) {
      mesh.refreshBoundingInfo(); // instance() gives the box of a body: the bus is far longer
      kit.paint(mesh, false);
    }
    one.holder.setEnabled(false);
    return one.holder;
  };

  // boxes and cylinders of one colour each, joined into one matt mesh
  function joined(name, parts) {
    const data = [];
    for (const [shape, size, at, hex, turn = [0, 0, 0]] of parts) {
      const one = shape === 'box' ? B.MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene)
        : B.MeshBuilder.CreateCylinder(name, { diameter: size[0], height: size[1], tessellation: size[2] ?? 16 }, scene);
      one.rotation.set(...turn);
      one.position.set(...at);
      one.bakeCurrentTransformIntoVertices();
      const v = one.getTotalVertices(), c = lin(hex);
      one.setVerticesData('color', [...Array(v)].flatMap(() => [...c, 1]));
      one.setVerticesData('uv', [...Array(v)].flatMap(() => [0, .92]));
      data.push(one);
    }
    const mesh = B.Mesh.MergeMeshes(data, true, true);
    mesh.name = name;
    kit.paint(mesh, false);
    mesh.setEnabled(false);
    return mesh;
  }

  let cake = null, spare = null, bus = null; // their files come later: more()
  const slice = joined('out slice', [
    ['cylinder', [.22, .07, 3], [0, 0, 0], '#F2C27A'],
    ['cylinder', [.225, .02, 3], [0, .045, 0], '#F48CA8'],
    ['cylinder', [.02, .07, 8], [0, .085, 0], '#FFF4D8'],
  ]);
  const phone = joined('out phone', [
    ['box', [.085, .165, .012], [0, 0, 0], '#23222C'],
    ['box', [.072, .14, .004], [0, 0, -.008], '#9FC4FF'],
  ]);
  const scooter = joined('out scooter', [
    ['box', [.2, .07, .86], [0, .17, 0], '#B8423A'],
    ['cylinder', [.24, .07], [0, .12, .47], '#2B2633', [0, 0, Math.PI / 2]],
    ['cylinder', [.24, .07], [0, .12, -.47], '#2B2633', [0, 0, Math.PI / 2]],
    ['box', [.05, .98, .05], [0, .64, .44], '#8A93A8', [-.12, 0, 0]],
    ['box', [.52, .045, .045], [0, 1.12, .38], '#2B2633'],
    ['box', [.16, .12, .2], [0, .27, -.36], '#7F9258'],
  ]);

  // in the garden the cake stands at the end of the table: from there you step back clear of the garden's own circle
  const kitchen = { x: 8.2, y: .93, z: -66.6 }, garden = { x: 7, y: .85, z: -81.9 };
  const thrown = { x: 8.5, y: .52, z: -79.5 }; // where the first one lands when you save yourself
  const place = (node, x, y, z, yaw = 0, tilt = 0) => {
    if (!node) return;
    node.position.set(x, y, z);
    node.rotationQuaternion = B.Quaternion.RotationYawPitchRoll(yaw, tilt, 0);
    node.setEnabled(true);
  };

  return {
    kitchenCake: kitchen, gardenCake: garden, thrownCake: thrown,
    // the cake and the bus, once their files and the sets' marks are in
    more() {
      if (cake) return;
      cake = still(boxes.prop_cake, 'out cake');
      spare = still(boxes.prop_cake, 'out cake two');
      bus = still(boxes.prop_bus, 'out bus');
      bus.position.set(-11.45, 0, -73.5);
      const at = anchors.at_cake;
      if (at) Object.assign(kitchen, { x: at.x, y: at.y, z: at.z, node: at.node });
      garden.y = anchors.garden_at_cake?.y ?? garden.y;
    },
    get busNode() { return bus; },
    // where: 'kitchen' 'carried' (the beat holds it) 'table'; fallen: the first one lies on the lawn and there are two
    cake(where, fallen) {
      spare?.setEnabled(false);
      if (where === 'kitchen') place(cake, kitchen.x, kitchen.y, kitchen.z);
      else if (where === 'table' && !fallen) place(cake, garden.x, garden.y, garden.z);
      else if (where === 'table') { place(cake, thrown.x, thrown.y, thrown.z, .6, Math.PI * .92); place(spare, garden.x, garden.y, garden.z); }
      slice.setEnabled(false);
      phone.setEnabled(false);
      scooter.setEnabled(false);
    },
    hold(x, y, z, yaw = 0, tilt = 0) { place(cake, x, y, z, yaw, tilt); },
    second() { place(spare, garden.x, garden.y, garden.z); },
    slice(x, y, z, yaw = 0) { place(slice, x, y, z, yaw); },
    phone(x, y, z, yaw = 0, tilt = 0) { place(phone, x, y, z, yaw, tilt); },
    scooter(x, y, z, yaw = 0) { place(scooter, x, y, z, yaw + Math.PI); }, // its front is +z, as the bodies'
    bus(on) { bus?.setEnabled(Boolean(on)); },
    shades(shades) {
      if (bus?.isEnabled()) shades.put(bus.position.x, .06, bus.position.z, 1.7, 2.8, 1);
      if (scooter.isEnabled()) shades.put(scooter.position.x, scooter.position.y, scooter.position.z, .3, 1.1, .8);
    },
    update() {},
  };
}
