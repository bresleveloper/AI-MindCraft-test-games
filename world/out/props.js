// The few things that move outside: the cake and Roni's second one, a slice, Moti's phone, Mr. Levi's scooter and the
// bus; and what stands at the echoes of your quests and secrets. OUT's file. None of them throws into the shadow map (it
// is drawn once): they get long shades like the people.
import { instance } from '../view/digital.js';
import { lin } from '../view/shade.js';
import { groundAt, heading } from './actor.js';
import { GARDEN } from './party.js';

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

  // a flat star of five points that faces +z: size [across, thick]
  function star(name, [across, thick]) {
    const positions = [], indices = [];
    for (const z of [thick / 2, -thick / 2]) for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5, r = (across / 2) * (i % 2 ? .46 : 1);
      positions.push(Math.sin(a) * r, Math.cos(a) * r, z);
    }
    positions.push(0, 0, thick / 2, 0, 0, -thick / 2);
    for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10;
      indices.push(20, i, j, 21, 10 + j, 10 + i, i, 10 + i, 10 + j, i, 10 + j, j);
    }
    const normals = [], mesh = new B.Mesh(name, scene);
    B.VertexData.ComputeNormals(positions, indices, normals);
    Object.assign(new B.VertexData(), { positions, normals, indices }).applyToMesh(mesh);
    return mesh;
  }

  // boxes, cylinders (size [across, high, sides, across the top]) and stars of one colour each, joined into one matt mesh.
  // Each may be turned, and before that stretched (by, in its own axes)
  function joined(name, parts) {
    const data = [];
    for (const [shape, size, at, hex, turn = [0, 0, 0], by] of parts) {
      const one = shape === 'box' ? B.MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene)
        : shape === 'star' ? star(name, size)
        : shape === 'ring' ? B.MeshBuilder.CreateTorus(name, { diameter: size[0], thickness: size[1], tessellation: 20 }, scene)
        : B.MeshBuilder.CreateCylinder(name, { diameterBottom: size[0], diameterTop: size[3] ?? size[0], height: size[1], tessellation: size[2] ?? 16 }, scene);
      if (by) one.scaling.set(...by);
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

  // ---- what stands at an echo (out/party.js says which and where), each facing +z: turned to where you come from, the
  // south, and a little to the middle of the garden ----
  const flatOn = [Math.PI / 2, 0, 0]; // a cylinder that faces the front
  const chair = (x, cushion) => [
    ['box', [.36, .05, .36], [x, .44, 0], '#C98E5A'], ['box', [.36, .36, .04], [x, .68, -.16], '#C98E5A'],
    ...[[-.15, -.15], [.15, -.15], [-.15, .15], [.15, .15]].map(([u, v]) => ['box', [.04, .42, .04], [x + u, .21, v], '#8A6A48']),
    ...(cushion ? [['box', [.3, .07, .3], [x, .5, .01], '#7BC06A']] : []),
  ];
  const carrier = (x, face) => [ // a delivery robot, its face towards the other one
    ['box', [.34, .28, .44], [x, .28, 0], '#E9EEF8'], ['box', [.3, .06, .4], [x, .45, 0], '#8FB8FF'],
    ...[-.15, .15].flatMap(z => [-.18, .18].map(u => ['cylinder', [.14, .05, 12], [x + u, .09, z], '#2B2633', [0, 0, Math.PI / 2]])),
    ['box', [.015, .12, .24], [x + face * .175, .31, 0], '#10203A'],
    ...[-.055, .055].map(z => ['box', [.012, .04, .04], [x + face * .186, .32, z], '#8FF5E1']),
    ['box', [.016, .3, .016], [x, .62, -.14], '#2B2633'], ['box', [.1, .07, .012], [x + .05, .74, -.14], '#FFB84D'],
  ];
  const tin = x => [ // one of Zip's: three, all the same
    ['box', [.16, .17, .12], [x, .37, 0], '#C8FF5A'], ['box', [.15, .12, .12], [x, .535, 0], '#C8FF5A'],
    ...[-.033, .033].map(u => ['box', [.028, .028, .008], [x + u, .545, .063], '#1A2410']),
    ['box', [.012, .08, .012], [x, .63, 0], '#5A6A2A'], ['box', [.032, .032, .032], [x, .68, 0], '#EFFFB8'],
  ];
  const note = (x, y) => [
    ['cylinder', [.11, .04, 10], [x, y, 0], '#FFD27A', flatOn], ['box', [.02, .22, .02], [x + .045, y + .11, 0], '#FFD27A'], ['box', [.08, .035, .02], [x + .075, y + .21, 0], '#FFD27A'],
  ];
  const ECHO = {
    letter: [ // on a stand: a letter with one word underlined, not in red
      ['cylinder', [.3, .04], [0, .02, 0], '#8A6A48'], ['cylinder', [.06, .95, 8], [0, .48, 0], '#8A6A48'],
      ['box', [.5, .64, .03], [0, 1.24, 0], '#A9825A'], ['box', [.42, .56, .012], [0, 1.24, .022], '#FFFBEF'],
      ...[1.42, 1.33, 1.15].map(y => ['box', [.3, .02, .004], [0, y, .03], '#55525F']),
      ['box', [.2, .02, .004], [-.05, 1.24, .03], '#55525F'], ['box', [.2, .016, .004], [-.05, 1.208, .031], '#2F6EC8'],
    ],
    queue: [ // two of them before one narrow gate
      ...carrier(-.42, 1), ...carrier(.42, -1),
      ...[-.25, .25].map(x => ['cylinder', [.07, 1.02, 10], [x, .51, -.4], '#6D7AA8']), ['box', [.58, .07, .07], [0, 1.02, -.4], '#FFB84D'],
    ],
    song: [ // a loudspeaker on a pole, and two notes
      ['cylinder', [.36, .06], [0, .03, 0], '#6A7086'], ['cylinder', [.08, 1.9, 10], [0, .95, 0], '#6A7086'],
      ['box', [.18, .18, .14], [0, 1.86, -.08], '#B0466E'], ['cylinder', [.14, .34, 18, .46], [0, 1.86, .13], '#FF8FC4', flatOn],
      ['cylinder', [.36, .012, 18], [0, 1.86, .302], '#4A2440', flatOn], ...note(.34, 2.12), ...note(-.34, 2.3),
    ],
    three: [...chair(-.48), ...chair(0), ...chair(.48, true)], // Roni's chairs
    vera: [ // a little table with a form, a box to tick, and a stamp
      ['cylinder', [.34, .04], [0, .02, 0], '#8A6A48'], ['cylinder', [.08, .52, 10], [0, .27, 0], '#8A6A48'], ['cylinder', [.56, .05, 20], [0, .55, 0], '#A9825A'],
      ['box', [.24, .01, .32], [-.08, .58, 0], '#FFFBEF'], ['box', [.08, .006, .08], [-.08, .587, .07], '#3E3D49'], ['box', [.056, .008, .056], [-.08, .588, .07], '#FFFBEF'],
      ['box', [.14, .06, .1], [.14, .605, 0], '#2A3A6A'], ['cylinder', [.05, .1, 10], [.14, .68, 0], '#8A5A32'], ['cylinder', [.1, .06, 14], [.14, .755, 0], '#6A4020'],
    ],
    zip: [['box', [.86, .28, .34], [0, .14, 0], '#8A6A48'], ...tin(-.26), ...tin(0), ...tin(.26)],
    sunny: [ // her phone, and 4.9 stars: the last one is a little small
      ['cylinder', [.32, .04], [0, .02, 0], '#B0466E'], ['cylinder', [.06, .98, 8], [0, .49, 0], '#B0466E'],
      ['box', [.26, .46, .035], [0, 1.2, 0], '#23222C'], ['box', [.22, .4, .008], [0, 1.2, .02], '#FF8FC4'],
      ...[-.46, -.23, 0, .23, .46].map((x, i) => ['star', [i === 4 ? .15 : .2, .04], [x, 1.66 + .12 * (1 - (x * x) / .2116), 0], '#FFC928']),
    ],
    // ---- the blackout: whoever came to hold a cable left something behind ----
    helperWardens: [ // the cable they held, coiled and tagged, and a form on a clipboard
      ['box', [.7, .1, .5], [0, .05, 0], '#8A6A48'],
      ...[.13, .19, .25].map(y => ['ring', [.42, .05], [-.12, y, 0], '#23222C']), ['box', [.1, .07, .008], [-.12, .2, .24], '#FFFBEF'],
      ['cylinder', [.05, .8, 8], [.3, .45, 0], '#8A93A8'], ['box', [.3, .4, .03], [.3, 1, 0], '#8FB8FF'], ['box', [.24, .32, .012], [.3, .98, .022], '#FFFBEF'],
      ...[1.08, 1.02, .96].map(y => ['box', [.17, .012, .004], [.3, y, .03], '#55525F']), ['box', [.07, .07, .004], [.34, .89, .03], '#D14A52'],
    ],
    helperStrays: [ // a heap of them, holding one end of a cable
      ...[[-.28, 0, 0], [0, 0, .04], [.28, 0, -.02], [-.14, .24, 0], [.14, .24, .02], [0, .48, 0]].flatMap(([x, y, z]) => [
        ['box', [.2, .2, .16], [x, y + .12, z], '#C8FF5A'], ...[-.04, .04].map(u => ['box', [.035, .035, .008], [x + u, y + .15, z + .083], '#1A2410'])]),
      ['cylinder', [.05, .9, 8], [0, .07, .22], '#23222C', [0, 0, Math.PI / 2]], ['cylinder', [.09, .1, 10], [.5, .07, .22], '#FFB84D', [0, 0, Math.PI / 2]],
    ],
    helperSocks: [ // two cable ends, tied with a sock
      ['box', [.66, .08, .4], [0, .04, 0], '#8A6A48'], ['cylinder', [.05, .5, 8], [-.24, .45, 0], '#23222C', [0, 0, -.9]], ['cylinder', [.05, .5, 8], [.24, .45, 0], '#23222C', [0, 0, .9]],
      ['cylinder', [.03, .6, 8], [0, .38, 0], '#8A6A48'],
      ...[0, 1, 2, 3, 4].map(i => ['cylinder', [.15, .07, 14], [0, .63 + i * .07, 0], i % 2 ? '#FFF4D8' : '#E0266E']), ['cylinder', [.14, .2, 14], [.08, .6, 0], '#E0266E', [0, 0, 1.2]],
    ],
    helperTirza: [ // a phone, and nearly a battery
      ['cylinder', [.3, .04], [0, .02, 0], '#8A6A48'], ['cylinder', [.06, .55, 8], [0, .3, 0], '#8A6A48'], ['box', [.5, .04, .3], [0, .58, 0], '#A9825A'],
      ['box', [.2, .34, .03], [-.1, .77, 0], '#23222C'], ['box', [.17, .28, .006], [-.1, .775, .019], '#FFD27A'], ['box', [.06, .06, .008], [-.1, .7, .02], '#23222C'],
      ['box', [.16, .12, .12], [.14, .66, 0], '#D14A52'], ['box', [.05, .035, .05], [.14, .737, 0], '#C9C9CF'], ['box', [.04, .02, .125], [.11, .66, 0], '#FFF4D8'],
    ],
    helperSmall: [ // something very dark and very small, and its very small footprints
      ['box', [.2, .2, .14], [0, .24, 0], '#2B2450'], ['ring', [.18, .05], [0, .46, 0], '#2B2450', [Math.PI / 2, 0, 0]], ['cylinder', [.05, .03, 10], [0, .46, .0], '#8FF5E1', flatOn],
      ...[-.055, .055].map(x => ['box', [.06, .14, .06], [x, .07, 0], '#2B2450']),
      ...[0, 1, 2, 3, 4].map(i => ['cylinder', [.07, .006, 10], [.2 + i * .11, .075, (i % 2 ? .07 : -.02)], '#3E3D49']),
    ],
    note: [['cylinder', [.06, .9, 8], [0, .45, 0], '#8A6A48'], ['box', [.4, .28, .03], [0, 1.02, 0], '#FFFBEF']],
  };
  // built now, behind the loading picture: nothing is made in play
  const echoMesh = Object.fromEntries(Object.entries(ECHO).map(([kind, parts]) => [kind, joined(`out echo ${kind}`, parts)]));
  let standing = [];

  // ---- what your body plays with when a maker's string is acted out (out/makers.js), each facing +z ----
  const napkin = [['box', [.3, .3, .006], [0, 0, 0], '#FFFDF4'], ...[.07, .02, -.03].map(y => ['box', [.2, .012, .004], [0, y, .006], '#8A93A8']),
    ['box', [.11, .018, .005], [.03, -.09, .006], '#21408C', [0, 0, .25]], ['box', [.05, .014, .005], [-.07, -.085, .006], '#21408C', [0, 0, -.6]]];
  const TOYS = {
    napkin, napkin2: napkin,
    note: note(0, 0), note2: note(0, 0), note3: note(0, 0),
    ...Object.fromEntries(['plate', 'plate2'].map(k => [k, [ // a plate with a slice of the cake and its candle
      ['cylinder', [.34, .016, 24, .36], [0, 0, 0], '#FFFBEF'], ['cylinder', [.26, .006, 24], [0, .011, 0], '#8FB8FF'],
      ['box', [.13, .055, .09], [0, .04, 0], '#C98A5A'], ['box', [.132, .022, .092], [0, .078, 0], '#F2A7B8'],
      ['cylinder', [.014, .07, 8], [0, .12, 0], '#FFF4D8'], ['cylinder', [.022, .03, 8, .004], [0, .17, 0], '#FFB84D'],
    ]])),
    jacket: [ // Shula's, hung on the body that nobody lives in (the still of THE ONE WHO STAYED); its origin is the neck
      ['box', [.74, .11, .36], [0, -.04, 0], '#B8642E'], ['box', [.3, .09, .26], [0, .03, -.03], '#8E4A22'],
      ['box', [.56, .6, .06], [0, -.38, -.18], '#B8642E'], ...[-1, 1].flatMap(k => [
        ['box', [.22, .58, .06], [k * .17, -.37, .2], '#B8642E'], ['box', [.08, .3, .02], [k * .09, -.22, .235], '#8E4A22', [0, 0, -k * .28]],
        ['box', [.14, .11, .02], [k * .17, -.52, .24], '#8E4A22'],
        ['box', [.17, .7, .2], [k * .45, -.38, .03], '#B8642E', [0, 0, k * .14]], ['box', [.18, .08, .21], [k * .5, -.74, .03], '#8E4A22', [0, 0, k * .14]],
      ]),
    ],
    fish: [ // Moti's signature, looking to the right
      ['cylinder', [.3, .012, 24], [0, 0, 0], '#2F8FE8', flatOn, [1, 1, .56]], ['cylinder', [.19, .012, 3], [-.19, 0, 0], '#2F8FE8', flatOn],
      ['cylinder', [.036, .016, 8], [.075, .02, .004], '#FFFBEF', flatOn], ['cylinder', [.018, .02, 8], [.08, .02, .005], '#10203A', flatOn],
    ],
  };
  const toyMesh = Object.fromEntries(Object.entries(TOYS).map(([name, parts]) => [name, joined(`out toy ${name}`, parts)]));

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
      for (const m of Object.values(toyMesh)) m.setEnabled(false);
    },
    toy(name, x, y, z, yaw = 0, tilt = 0, size = 1) { const m = toyMesh[name]; m?.scaling.setAll(size); place(m, x, y, z, yaw, tilt); },
    hold(x, y, z, yaw = 0, tilt = 0) { place(cake, x, y, z, yaw, tilt); },
    second() { place(spare, garden.x, garden.y, garden.z); },
    slice(x, y, z, yaw = 0) { place(slice, x, y, z, yaw); },
    phone(x, y, z, yaw = 0, tilt = 0) { place(phone, x, y, z, yaw, tilt); },
    scooter(x, y, z, yaw = 0) { place(scooter, x, y, z, yaw + Math.PI); }, // its front is +z, as the bodies'
    bus(on) { bus?.setEnabled(Boolean(on)); },
    // the spots that stand now ([{ id, kind, x, z }]). t: for the chairs that are there and then are not
    echoes(list = [], t = 0) {
      for (const m of Object.values(echoMesh)) m.setEnabled(false);
      standing = list.filter(e => !(e.id === 'threeCircle' && t % 5 > 3.6));
      for (const e of standing) place(echoMesh[e.kind] ?? echoMesh.note, e.x, groundAt(e.x, e.z), e.z, heading([e.x, e.z], [(e.x + GARDEN.x) / 2, e.z + 6]) + Math.PI);
    },
    shades(shades) {
      for (const e of standing) shades.put(e.x, groundAt(e.x, e.z), e.z, e.kind === 'queue' || e.kind === 'three' ? .6 : .26, 1.1, .7);
      if (bus?.isEnabled()) shades.put(bus.position.x, .06, bus.position.z, 1.7, 2.8, 1);
      if (scooter.isEnabled()) shades.put(scooter.position.x, scooter.position.y, scooter.position.z, .3, 1.1, .8);
    },
    update() {},
  };
}
