// The painted words of the world outside, on the blank places the artist left (art-src\world): number 62, the bakery,
// the letterbox, the sign on the lawn, the kennel, the list on the fridge, the bus. OUT's file.
//   const labels = createLabels(stage, kit, anchors)   anchors: { name: { node } } of the sets that are in
//   labels.hang(bus)                                   paints what can be painted now; again when more sets are in
//   labels.list(state)                                 the fridge says what the story says
import { W } from './words.js';

const HAND = '"Segoe Print", "Comic Sans MS", cursive', PRINT = 'Bahnschrift, "Segoe UI", sans-serif';
// name: [anchor, wide, high (m), text, paper, ink, font, how big a line is (share of the height)]
const SIGNS = {
  number: ['at_62', .26, .17, W.number, '#24408C', '#FBF6E9', PRINT, .76],
  bread: ['at_bread', 2.1, .32, W.bread, '#F4E2BD', '#7A3F1D', 'Georgia, serif', .74],
  advert: ['at_letterbox', .24, .075, 'NO ADVERTS', '#FFFBEF', '#B3271E', PRINT, .56],
  grass: ['garden_at_grass', .54, .28, W.grass, '#2F6E3D', '#F6F3E6', PRINT, .30],
  pixel: ['garden_at_kennel', .38, .12, W.pixel, '#A06A3C', '#2A170B', HAND, .66],
};

export function createLabels(stage, kit, anchors) {
  const B = globalThis.BABYLON, { scene } = stage;

  function paint(name, wide, high, draw) {
    const px = 512, tall = Math.max(64, Math.round((px * high) / wide));
    const texture = new B.DynamicTexture(`out sign ${name}`, { width: px, height: tall }, scene, true, B.Texture.TRILINEAR_SAMPLINGMODE);
    draw(texture.getContext(), px, tall);
    texture.update();
    texture.anisotropicFilteringLevel = 8;
    return texture;
  }
  const words = (text, paper, ink, font, share) => (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = paper;
    g.beginPath();
    g.roundRect(3, 3, w - 6, h - 6, Math.min(w, h) * .12);
    g.fill();
    g.strokeStyle = ink;
    g.globalAlpha = .55;
    g.lineWidth = Math.max(3, h * .035);
    g.beginPath();
    g.roundRect(14, 14, w - 28, h - 28, Math.min(w, h) * .08);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lines = String(text).split('\n');
    let size = h * share;
    g.font = `700 ${size}px ${font}`;
    const widest = Math.max(...lines.map(l => g.measureText(l).width));
    if (widest > w * .86) size *= (w * .86) / widest;
    g.font = `700 ${size}px ${font}`;
    lines.forEach((line, i) => g.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12 + size * .04));
  };

  // a quad that faces +z of its own, a little in front of the place it is for
  function quad(name, wide, high, material) {
    const mesh = new B.Mesh(`out sign ${name}`, scene), w = wide / 2, h = high / 2;
    Object.assign(new B.VertexData(), {
      positions: [-w, -h, .012, w, -h, .012, w, h, .012, -w, h, .012], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3],
    }).applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }
  const hangAt = (mesh, node) => {
    node.computeWorldMatrix(true);
    const turn = new B.Quaternion(), at = new B.Vector3();
    node.getWorldMatrix().decompose(new B.Vector3(), turn, at);
    mesh.rotationQuaternion = turn;
    mesh.position = at;
  };

  const hung = new Set();
  function hang(bus) {
    for (const [name, [anchor, wide, high, text, paper, ink, font, share]] of Object.entries(SIGNS)) {
      const at = anchors[anchor];
      if (!at || hung.has(name)) continue;
      hung.add(name);
      hangAt(quad(name, wide, high, kit.label(paint(name, wide, high, words(text, paper, ink, font, share)), name)), at.node);
    }
    if (!bus || hung.has('bus')) return;
    hung.add('bus');
    // the bus says where it goes, on both ends: a child of the bus, so it comes and goes with it
    const board = paint('bus', 1.14, .2, words(W.bus, '#121218', '#FFC24D', PRINT, .62));
    for (const end of ['at_label', 'at_rear']) {
      const node = bus.getDescendants(false).find(n => n.name === end);
      if (!node) continue;
      const mesh = quad(`bus ${end}`, end === 'at_label' ? 1.14 : .84, .2, kit.label(board, end));
      mesh.parent = node;
    }
  }
  hang(null);

  // Roni's list on the fridge, in pencil: what stands on it is what you did
  let listed = null, sheet = null, paper = null;
  return {
    hang,
    list(state = {}) {
      const at = anchors.at_list;
      if (!at) return;
      const text = state.flags?.saidList ? W.list.replace('{name}', state.name ?? '') : W.listEmpty;
      if (text === listed) return;
      listed = text;
      const draw = (g, w, h) => {
        g.fillStyle = '#FCF9EF';
        g.fillRect(4, 4, w - 8, h - 8);
        g.strokeStyle = 'rgba(80, 130, 200, .35)';
        g.lineWidth = 3;
        for (let y = h * .2; y < h - 10; y += h * .11) { g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); }
        g.fillStyle = '#3E3D49';
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        const lines = text.split('\n');
        lines.forEach((line, i) => {
          let size = w * (i ? .14 : .17);
          g.font = `${size}px ${HAND}`;
          const wide = g.measureText(line).width;
          if (wide > w * .86) g.font = `${(size *= (w * .86) / wide)}px ${HAND}`;
          g.fillText(line, w / 2, h * (.18 + .22 * i));
        });
        g.fillStyle = '#C0392B';
        g.beginPath();
        g.arc(w / 2, h * .045, w * .045, 0, Math.PI * 2); // the magnet
        g.fill();
      };
      if (!paper) {
        paper = paint('list', .26, .38, draw);
        sheet = quad('list', .26, .38, kit.label(paper, 'list'));
        hangAt(sheet, at.node);
      } else {
        draw(paper.getContext(), paper.getSize().width, paper.getSize().height);
        paper.update();
      }
    },
  };
}
