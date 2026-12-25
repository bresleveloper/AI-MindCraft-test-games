// Guests as cards of glass that turn to you, all in one draw (architecture.md, section 8; art-direction.md, 6). CAST's file.
//   createGuests(stage, ground) → { make(who, { at, y }) → body, update(eye, dt), hear(e) }
// Six drawings side by side in one picture, painted here when the page loads: each dashed, and each in colour. Six body
// shapes told apart by outline alone, in the proportions of the standing ones (assets/npc_guests.glb). On 'yes' the
// colour rises from the feet in 1.1 s, and at the top the head nods.
import { material } from '../view/shade.js';
import { GUESTS } from './model.js';

const W = 1.6, H = 2.35, FEET = .13;  // m: the card, and how far over its lower edge the feet stand
const PX = 200, CW = W * PX, CH = H * PX;
const RISE = 1.1, FAR = 120;          // s: the colour comes; m: beyond, no card
const INK = '#EAF6FF', LINE = .034;

// ---- shapes, in metres, feet at 0, +x to your right as you look at the card ----
const E = (x, y, rx, ry = rx) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, 7); return p; };
const R = (x, y, w, h, r = .03) => { const p = new Path2D(); p.roundRect(x - w / 2, y, w, h, r); return p; };
const P = (...pts) => { // a soft closed shape through points
  const p = new Path2D(), n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  p.moveTo(...mid(pts[n - 1], pts[0]));
  pts.forEach((q, i) => p.quadraticCurveTo(...q, ...mid(q, pts[(i + 1) % n])));
  p.closePath();
  return p;
};
const Q = (...pts) => { const p = new Path2D(); pts.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); p.closePath(); return p; };
// a limb: from a to b, round at both ends
function L([x1, y1], [x2, y2], r1, r2 = r1) {
  const a = Math.atan2(y2 - y1, x2 - x1), p = new Path2D();
  p.arc(x1, y1, r1, a + Math.PI / 2, a + Math.PI * 1.5);
  p.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
  p.closePath();
  return p;
}
const eyes = (x, y, r = .022, c = '#1D2238') => [[c, E(-x, y, r * .85, r * 1.1)], [c, E(x, y, r * .85, r * 1.1)]];
const smile = (y, w = .05, c = '#A8453C') => [c, P([-w, y + .012], [0, y - .016], [w, y + .012], [0, y - .002])];
const legs = (c, x, top, r, shoe, long = .085) => [[c, L([-x, top], [-x * 1.05, .09], r, r * .8)], [c, L([x, top], [x * 1.05, .09], r, r * .8)],
  [shoe, E(-x * 1.15, .048, long, .048)], [shoe, E(x * 1.15, .048, long, .048)]];

// each: [colour, shape], from back to front
const DRAWINGS = {
  benny: () => { // the BEAN: a big head, a round back, a bag bigger than he is
    const red = '#E5453D', skin = '#F0BC92', gold = '#FFD36A', leather = '#B07242', flap = '#8C572F';
    return [...legs('#444A6B', .11, .52, .078, '#3A2F3A', .1),
      [red, P([-.14, .41], [-.27, .56], [-.25, .77], [-.19, .95], [-.14, 1.09], [0, 1.12], [.14, 1.09], [.19, .95], [.25, .77], [.27, .56], [.14, .41])],
      [red, L([-.185, .98], [-.335, .66], .066, .05)], [red, L([.185, .98], [.33, .63], .066, .05)], [skin, E(-.345, .62, .05)], [skin, E(.34, .59, .05)],
      [gold, E(0, .66, .02)], [gold, E(0, .8, .02)], [gold, E(0, .94, .02)],
      [skin, E(0, 1.285, .19)], ['#6A3F24', P([-.205, 1.33], [-.2, 1.42], [-.11, 1.43], [-.165, 1.25])], ['#6A3F24', P([.205, 1.33], [.2, 1.42], [.11, 1.43], [.165, 1.25])],
      ...eyes(.068, 1.295, .026), ['#DB9A74', E(0, 1.25, .03, .034)], smile(1.195),
      [red, P([-.23, 1.405], [-.215, 1.52], [0, 1.575], [.215, 1.52], [.23, 1.405], [0, 1.43])], ['#2A2433', R(0, 1.385, .34, .045, .02)], [gold, E(0, 1.475, .028)],
      [leather, R(.475, .24, .35, .6, .09)], [flap, R(.48, .66, .37, .18, .07)],
      ['#FFF8EE', Q([.35, .82], [.33, 1.02], [.45, 1.04], [.47, .84])], ['#FFF8EE', Q([.46, .84], [.465, 1.08], [.57, 1.07], [.56, .84])], ['#FFF8EE', Q([.55, .82], [.62, 1.01], [.71, .97], [.64, .8])],
      ['#E5484D', R(.43, .96, .045, .05, .008)], ['#2E5E8C', R(.53, 1.0, .045, .05, .008)], [flap, L([-.17, 1.05], [.34, .8], .022)], [gold, E(.6, .7, .034)]];
  },
  rivka: () => { // the PEAR: narrow above, wide below, a ticket in her hand
    const blouse = '#FFD34D', skin = '#F2C9A5', hair = '#8E6A4A', red = '#C9433A';
    return [...legs(skin, .085, .6, .056, red, .08),
      ['#64769A', P([-.23, .33], [-.335, .45], [-.32, .66], [-.215, .83], [-.18, .89], [.18, .89], [.215, .83], [.32, .66], [.335, .45], [.23, .33])],
      [blouse, P([-.19, .83], [-.182, 1.0], [-.19, 1.16], [-.13, 1.26], [-.06, 1.3], [.06, 1.3], [.13, 1.26], [.19, 1.16], [.182, 1.0], [.19, .83])],
      ['#3B3F58', R(0, .815, .42, .05)], ['#FFF6EC', Q([-.085, 1.262], [0, 1.135], [.085, 1.262], [0, 1.205])],
      [blouse, L([.18, 1.155], [.385, .81], .055, .04)], [skin, E(.395, .775, .045)],
      [blouse, L([-.18, 1.155], [-.335, .93], .055, .047)], [blouse, L([-.335, .93], [-.21, 1.015], .047, .038)],
      ['#FFF8EE', R(-.215, 1.01, .125, .175, .008)], ['#2E5E8C', R(-.215, 1.135, .085, .012, .002)], ['#2E5E8C', R(-.215, 1.1, .085, .012, .002)], ['#2E5E8C', R(-.215, 1.065, .085, .012, .002)],
      [skin, E(-.18, 1.02, .042)],
      [skin, E(0, 1.435, .142, .153)],
      [hair, P([-.175, 1.4], [-.17, 1.55], [-.06, 1.615], [.06, 1.615], [.17, 1.55], [.175, 1.4], [.12, 1.5], [0, 1.54], [-.12, 1.5])], [hair, E(0, 1.645, .082, .068)],
      ['#E5484D', R(0, 1.592, .12, .022, .008)], ['#FFE07A', E(-.148, 1.385, .02)], ['#FFE07A', E(.148, 1.385, .02)],
      ...eyes(.05, 1.44, .021), ['#DB9A74', E(0, 1.4, .02, .026)], smile(1.362, .045, '#C0392F')];
  },
  noa: () => { // the REED: tall and straight, always running
    const coral = '#FF7A66', skin = '#D29A74', hair = '#2B1D16', navy = '#34426C';
    return [[skin, L([-.075, .62], [-.085, .09], .048, .038)], [skin, L([.075, .62], [.085, .09], .048, .038)],
      [navy, L([-.072, .93], [-.078, .6], .064, .053)], [navy, L([.072, .93], [.078, .6], .064, .053)],
      ['#F4F5FA', E(-.095, .052, .095, .05)], ['#F4F5FA', E(.095, .052, .095, .05)], [coral, R(-.095, .002, .19, .022, .01)], [coral, R(.095, .002, .19, .022, .01)],
      [navy, P([-.115, .87], [-.145, .93], [-.115, 1.04], [.115, 1.04], [.145, .93], [.115, .87], [0, .9])],
      [skin, L([-.15, 1.38], [-.255, 1.15], .043, .036)], [skin, L([.15, 1.38], [.255, 1.15], .043, .036)],
      [coral, P([-.11, .99], [-.118, 1.16], [-.165, 1.34], [-.14, 1.43], [-.05, 1.475], [.05, 1.475], [.14, 1.43], [.165, 1.34], [.118, 1.16], [.11, .99])],
      ['#F4F5FA', R(0, 1.295, .15, .02, .008)], ['#F4F5FA', R(0, 1.248, .1, .012, .005)],
      [skin, L([-.255, 1.15], [-.19, 1.06], .036, .033)], [skin, L([.255, 1.15], [.19, 1.06], .036, .033)], [skin, E(-.185, 1.05, .042)], [skin, E(.185, 1.05, .042)],
      [skin, R(0, 1.45, .068, .09)],
      [hair, P([.08, 1.72], [.23, 1.73], [.295, 1.6], [.265, 1.45], [.21, 1.56], [.11, 1.65])],
      [skin, E(0, 1.615, .128, .146)],
      [hair, P([-.14, 1.59], [-.14, 1.73], [-.06, 1.785], [.06, 1.785], [.14, 1.73], [.14, 1.59], [.085, 1.7], [0, 1.715], [-.085, 1.7])],
      ['#FFFFFF', R(0, 1.668, .285, .036, .012)],
      ...eyes(.047, 1.615, .019), ['#B87F5C', E(0, 1.578, .018, .022)], smile(1.543, .042)];
  },
  peleg: () => { // the PIN: a white coat, bald on top, and a toothbrush wrapped as a present
    const coat = '#F6F7FB', skin = '#F0BC92', hair = '#D4D4DE', frame = '#2A2433';
    return [...legs('#7A705F', .078, .72, .056, '#5B4636', .085),
      [coat, P([-.19, .55], [-.163, .8], [-.162, 1.02], [-.185, 1.19], [-.135, 1.28], [-.056, 1.315], [.056, 1.315], [.135, 1.28], [.185, 1.19], [.162, 1.02], [.163, .8], [.19, .55], [0, .545])],
      ['#7FB4E6', Q([-.072, 1.302], [0, 1.06], [.072, 1.302])], ['#C9CEDD', R(0, .57, .012, .48, .004)], ['#8A93A8', E(.035, .7, .015)], ['#8A93A8', E(.035, .86, .015)],
      ['#C9CEDD', R(-.095, .72, .08, .016, .004)], ['#C9CEDD', R(.095, .72, .08, .016, .004)],
      [coat, L([.172, 1.195], [.235, .81], .052, .04)], [skin, E(.24, .775, .045)], [coat, L([-.172, 1.195], [-.272, .95], .052, .044)],
      ['#FF6FA0', L([-.085, .93], [-.215, 1.235], .04)], ['#5AC8FA', L([-.222, 1.252], [-.248, 1.313], .014)], ['#FFFFFF', R(-.268, 1.29, .042, .075, .008)],
      ['#FFD36A', L([-.195, 1.06], [-.105, 1.1], .016)], ['#FFD36A', E(-.172, 1.098, .03, .022)], ['#FFD36A', E(-.128, 1.062, .03, .022)],
      [coat, L([-.272, .95], [-.17, .975], .044, .036)], [skin, E(-.15, .985, .045)],
      [skin, E(0, 1.485, .136, .16)], [hair, P([-.19, 1.53], [-.165, 1.575], [-.115, 1.55], [-.12, 1.43], [-.165, 1.42])], [hair, P([.19, 1.53], [.165, 1.575], [.115, 1.55], [.12, 1.43], [.165, 1.42])],
      [frame, E(-.053, 1.497, .044)], [frame, E(.053, 1.497, .044)], ['#CFEAF7', E(-.053, 1.497, .032)], ['#CFEAF7', E(.053, 1.497, .032)], [frame, R(0, 1.492, .03, .01, .003)],
      ...eyes(.053, 1.497, .016), ['#DB9A74', E(0, 1.448, .024, .032)], smile(1.405, .042)];
  },
  shalom: () => { // the BALL: a wine waistcoat and one finger up
    const wine = '#9C3650', shirt = '#FFF8EE', skin = '#EBB086', hair = '#C6C9D4', gold = '#FFD36A';
    return [...legs('#434352', .13, .54, .078, '#3A2F3A', .1),
      [shirt, L([.27, 1.03], [.485, .7], .074, .05)], [skin, E(.492, .66, .054)],
      [shirt, L([-.27, 1.03], [-.49, .95], .074, .062)],
      [wine, P([-.2, .42], [-.36, .53], [-.405, .76], [-.35, .97], [-.23, 1.11], [-.09, 1.18], [.09, 1.18], [.23, 1.11], [.35, .97], [.405, .76], [.36, .53], [.2, .42])],
      [shirt, Q([-.15, 1.155], [0, .8], [.15, 1.155])], [gold, E(0, .59, .022)], [gold, E(0, .695, .022)], [gold, E(0, .8, .022)],
      [gold, P([.02, .675], [.14, .62], [.27, .665], [.14, .645])], [gold, E(.265, .66, .024)],
      [shirt, L([-.49, .95], [-.505, 1.215], .062, .05)], [skin, L([-.505, 1.3], [-.5, 1.43], .022, .018)], [skin, E(-.505, 1.272, .054)],
      [skin, E(0, 1.355, .173, .172)], [hair, E(-.163, 1.375, .05, .072)], [hair, E(.163, 1.375, .05, .072)],
      [hair, L([-.1, 1.42], [-.036, 1.425], .013)], [hair, L([.036, 1.425], [.1, 1.42], .013)],
      ...eyes(.062, 1.385, .022), ['#C97F63', E(0, 1.335, .034, .04)], smile(1.255, .04),
      [hair, P([-.115, 1.265], [-.06, 1.325], [0, 1.3], [.06, 1.325], [.115, 1.265], [.05, 1.285], [0, 1.275], [-.05, 1.285])]];
  },
  driver: () => { // the BLOCK: shoulders like a door, a cap, the timetable of line 62
    const blue = '#3B5192', dark = '#2A3969', skin = '#D29A74', gold = '#FFD36A', black = '#1A1620';
    return [...legs(dark, .145, .9, .096, '#2A2433', .11),
      [blue, L([.385, 1.385], [.505, .83], .096, .07)], [skin, E(.512, .775, .066)], [blue, L([-.385, 1.385], [-.515, 1.085], .096, .082)],
      [blue, Q([-.21, .84], [-.25, .92], [-.245, 1.06], [-.335, 1.26], [-.41, 1.43], [-.36, 1.49], [-.11, 1.535], [.11, 1.535], [.36, 1.49], [.41, 1.43], [.335, 1.26], [.245, 1.06], [.25, .92], [.21, .84])],
      ['#DDE6F5', Q([-.085, 1.52], [0, 1.31], [.085, 1.52])], ['#C9372F', Q([-.022, 1.5], [.022, 1.5], [.035, 1.32], [0, 1.28], [-.035, 1.32])],
      ['#2A2433', R(0, .975, .5, .055, .012)], [gold, E(.045, 1.1, .022)], [gold, E(.045, 1.2, .022)], [gold, R(.17, 1.3, .085, .05, .008)],
      [gold, R(-.3, 1.475, .12, .042, .012)], [gold, R(.3, 1.475, .12, .042, .012)],
      [blue, L([-.515, 1.085], [-.32, 1.14], .082, .064)],
      ['#FFF8EE', R(-.215, 1.07, .215, .285, .01)], ['#D8453E', R(-.215, 1.305, .18, .032, .004)],
      ['#2F4178', R(-.215, 1.255, .15, .014, .002)], ['#2F4178', R(-.215, 1.21, .15, .014, .002)], ['#2F4178', R(-.215, 1.165, .15, .014, .002)], ['#2F4178', R(-.215, 1.12, .15, .014, .002)],
      [skin, E(-.3, 1.15, .064)],
      [skin, R(0, 1.5, .09, .08)], [skin, E(0, 1.685, .15, .162)],
      ['#2B1D16', P([-.165, 1.68], [-.16, 1.76], [-.11, 1.76], [-.14, 1.64])], ['#2B1D16', P([.165, 1.68], [.16, 1.76], [.11, 1.76], [.14, 1.64])],
      ...eyes(.055, 1.69, .022), ['#B87F5C', E(0, 1.645, .028, .034)], smile(1.6, .048),
      [blue, P([-.19, 1.77], [-.185, 1.875], [0, 1.915], [.185, 1.875], [.19, 1.77], [0, 1.795])], [black, R(0, 1.752, .31, .046, .018)], [gold, E(0, 1.838, .03)]];
  },
};

// one guest in its two ways, into the column of the picture: the upper row dashed, the lower in colour
function paint(g, column, parts) {
  for (const [row, dashed] of [[0, true], [1, false]]) {
    g.save();
    g.beginPath();
    g.rect(column * CW, row * CH, CW, CH);
    g.clip();
    g.translate(column * CW + CW / 2, (row + 1) * CH - FEET * PX);
    g.scale(PX, -PX);
    g.strokeStyle = INK;
    g.lineWidth = LINE * 2;
    g.lineJoin = 'round';
    g.setLineDash(dashed ? [.085, .06] : []);
    for (const [, shape] of parts) g.stroke(shape);
    g.globalCompositeOperation = 'destination-out'; // the inner halves go: what stays is the outline of all of it
    g.setLineDash([]);
    for (const [, shape] of parts) g.fill(shape);
    g.globalCompositeOperation = 'source-over';
    if (!dashed) for (const [colour, shape] of parts) {
      g.fillStyle = colour;
      g.fill(shape);
    }
    g.restore();
  }
}

const VERTEX = `precision highp float; precision highp int; attribute vec3 position; attribute float aCard;
uniform mat4 viewProjection; uniform highp vec3 uEye; uniform highp float uTime; uniform vec4 uCard[6], uMore[6];
varying vec2 vU, vO; varying vec3 vP; varying float vKnown;
void main(){
  int i=int(aCard+.5); vec4 c=uCard[i], m=uMore[i]; // c: its feet, how much has colour. m: column, nod, start, shown
  vec3 f=uEye-c.xyz; f.y=0.; f=normalize(f+vec3(0.,0.,1e-4)); vec3 right=vec3(f.z,0.,-f.x);
  vec2 o=position.xy; float top=smoothstep(1.2,1.9,o.y); // the upper part nods to you
  vec3 p=c.xyz+right*(o.x+sin(uTime*38.)*m.z*.05)+vec3(0.,o.y+m.z*.08-m.y*top*.07,0.)+f*m.y*top*.25;
  vP=p; vO=vec2(o.x,o.y-${(H / 2).toFixed(3)}); vU=vec2((m.x+o.x/${W.toFixed(2)}+.5)/6.,o.y/${H.toFixed(2)}); vKnown=c.w;
  gl_Position=m.w<.5?vec4(0.,0.,2.,1.):viewProjection*vec4(p,1.);
}`;

const FRAGMENT = `
varying vec2 vU, vO; varying vec3 vP; varying float vKnown; uniform sampler2D uPic;
void main(){
  float y=vU.y*${H.toFixed(2)}-${FEET.toFixed(2)}, front=mix(-.2,2.25,vKnown); // the colour rises from the feet
  vec4 full=texture(uPic,vec2(vU.x,vU.y*.5)), dashed=texture(uPic,vec2(vU.x,vU.y*.5+.5)), t=y<front?full:dashed;
  float edge=vKnown>0.&&vKnown<1.?1.-smoothstep(0.,.05,abs(y-front)):0.;
  vec2 q=abs(vO)-vec2(${(W / 2 - .16).toFixed(3)},${(H / 2 - .16).toFixed(3)}); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.14, w=fwidth(d);
  float inside=1.-smoothstep(0.,w,d), rim=1.-smoothstep(.012,.012+w,abs(d+.02)), shine=smoothstep(.12,0.,abs(vO.x*.8+vO.y*.35-.62))*.10;
  vec3 c=mix(vec3(.10,.30,.42)*.55,pow(t.rgb,vec3(2.2))*.95,t.a); float a=max(t.a*.97,.24+shine);
  c=mix(c,vec3(.62,.85,1.),rim*.9+shine*(1.-t.a)); c+=vec3(.6,.9,1.)*edge*.6; a=max(a,rim*.95)*inside;
  if(a<.004) discard;
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  gl_FragColor=vec4(haze(c,V,dist*.5),a);
}`;

export function createGuests(stage, ground) {
  const B = globalThis.BABYLON, { scene } = stage;
  const picture = new B.DynamicTexture('guests', { width: CW * 6, height: CH * 2 }, scene, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  const g = picture.getContext();
  GUESTS.forEach((who, i) => paint(g, i, DRAWINGS[who]()));
  picture.update(true);
  picture.hasAlpha = true;
  picture.anisotropicFilteringLevel = 8;
  picture.wrapU = picture.wrapV = B.Texture.CLAMP_ADDRESSMODE;

  // one card a guest, cut in rows so that its top can nod
  const rows = [0, 1.2, 1.5, 1.9, H], positions = [], card = [], indices = [];
  GUESTS.forEach((_, i) => {
    const first = positions.length / 3;
    for (const y of rows) for (const x of [-W / 2, W / 2]) { positions.push(x, y, 0); card.push(i); }
    for (let r = 0; r < rows.length - 1; r++) {
      const a = first + r * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  });
  const mesh = new B.Mesh('guest cards', scene), data = new B.VertexData();
  Object.assign(data, { positions, indices });
  data.applyToMesh(mesh);
  mesh.setVerticesData('aCard', card, false, 1);
  const mat = material(stage, 'guest cards', VERTEX, FRAGMENT, { attributes: ['position', 'aCard'], uniforms: ['uCard', 'uMore'], samplers: ['uPic'], blend: B.Constants.ALPHA_COMBINE });
  mat.setTexture('uPic', picture);
  Object.assign(mesh, { material: mat, isPickable: false, alwaysSelectAsActiveMesh: true });
  mesh.setEnabled(false);

  const uCard = new Array(24).fill(0), uMore = new Array(24).fill(0);
  const slots = GUESTS.map((who, i) => ({ who, i, x: 0, y: 0, z: 0, used: false, shown: true, known: 0, rising: false, nod: 0, start: 0 }));
  mat.setArray4('uCard', uCard);
  mat.setArray4('uMore', uMore);

  return {
    make(who, { at = [0, 0], y = null } = {}) {
      const s = slots[GUESTS.indexOf(who)];
      Object.assign(s, { used: true, shown: true, x: at[0], z: at[1], y: (y ?? ground(at[0], at[1])) + .06, known: 0, rising: false, nod: 0 });
      return {
        who,
        ready: Promise.resolve(),
        mesh: null,
        place(x, yy, z) { Object.assign(s, { x, z, y: (yy ?? ground(x, z)) + .06 }); },
        mood(name) {
          if (name === 'yes') s.rising = s.known < 1;
          else if (name === 'known') Object.assign(s, { known: 1, rising: false });
          else if (name === 'ask' || name === 'no') Object.assign(s, { known: 0, rising: false });
        },
        nod() { s.nod = .7; },
        show(on) { s.shown = on; },
        clip() {},
        look() {},
        part() {},
        dispose() { s.used = false; },
      };
    },
    hear(e) {
      for (const s of slots) if (s.used && Math.hypot(s.x - e.x, s.z - e.z) <= (e.r ?? 25) + 2) s.start = .45;
    },
    update(eye, dt) {
      let any = false;
      for (const s of slots) {
        if (s.rising) {
          s.known = Math.min(1, s.known + dt / RISE);
          if (s.known === 1) Object.assign(s, { rising: false, nod: .7 });
        }
        s.nod = Math.max(0, s.nod - dt);
        s.start = Math.max(0, s.start - dt);
        const on = s.used && s.shown && Math.hypot(s.x - eye.x, s.z - eye.z) < FAR;
        any ||= on;
        uCard.splice(s.i * 4, 4, s.x, s.y, s.z, s.known);
        uMore.splice(s.i * 4, 4, s.i, s.nod > 0 ? Math.sin((1 - s.nod / .7) * Math.PI) : 0, s.start > 0 && !stage.calm ? Math.sin((1 - s.start / .45) * Math.PI) : 0, on ? 1 : 0);
      }
      if (mesh.isEnabled() !== any) mesh.setEnabled(any);
      if (!any) return;
      mat.setArray4('uCard', uCard);
      mat.setArray4('uMore', uMore);
    },
  };
}
