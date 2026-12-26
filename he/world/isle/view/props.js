// The things scattered over the big island: the leftovers of the web (art direction, 4), ten kinds, one draw each, thin
// instances filled again every 24 m with the nearest ones. None where the story walks: the ledge, the ways, the places,
// the exam's floor, the course, the lorry's ring, the stairs, where a quest stands; and none where you have not been.
// DRESS's file.
//   createProps(stage, kit) → { update(x, z) }
import { thingShader } from '../../view/kit.js';
import { material } from '../../view/shade.js';
import { dice, PLACES, WAYS } from '../map.js';
import { along, heightAt, ledgeOut, shown } from '../land.js';
import { keptFree } from '../things.js';

const KINDS = 10, EACH = [110, 90, 60, 50], REACH = 190, AGAIN = 24; // by level: how many of each kind stand at once
const CLUMPS = 150, IN_CLUMP = 5;

const VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec4 c, e, q;
#include<instancesDeclaration>
uniform mat4 viewProjection; uniform sampler2D uKnown; varying vec3 vP, vN; varying vec4 vC, vE, vQ;
void main(){
#include<instancesVertex>
vec4 p=finalWorld*vec4(position,1.); vP=p.xyz; vN=mat3(finalWorld)*normal; vC=c; vE=e; vQ=q; gl_Position=viewProjection*p;
if(textureLod(uKnown,finalWorld[3].xz/1408.+.5,0.).r<.5) gl_Position=vec4(0.,0.,-2.,1.); }`; // not where you have not been

// ten of them. Small: a few hundred triangles each, at most
function shapes(b, k, rnd) {
  const glass = (body, rim, more) => b.paint(body, rim, more);
  const pole = (x, z, y1, r = .09, x1 = x, z1 = z) => b.tube([[x, -.2, z], [x1, y1, z1]], r, 5);
  if (k === 0) { // a light tree
    glass('#123A55', '#8FF5E1', { glow: .2 }); pole(0, 0, 2.2, .16, .15, 0);
    glass('#2FA9A0', '#C9FFF6', { glow: .55 });
    for (const [x, y, z, s] of [[.15, 2.7, 0, 1.2], [-.5, 2.25, .2, .7], [.75, 2.3, -.25, .75], [.1, 3.55, .1, .65]]) b.box(x, y, z, s, s * .8, s, { bevel: s * .3 });
  } else if (k === 1) { // another: thin, in discs
    glass('#1A3560', '#7FB0FF', { glow: .2 }); pole(0, 0, 3.8, .11);
    glass('#4C7CD8', '#DCE8FF', { glow: .45 });
    for (const [y, r] of [[1.9, .85], [2.8, .65], [3.6, .42]]) b.round(0, 0, r, y, y + .16, 9, { bevel: .05 });
    glass('#D8F4FF', '#FFFFFF', { glow: 1.1 }).box(0, 4.05, 0, .22, .22, .22, { bevel: .08 });
  } else if (k === 2) { // scroll bars that stand like reeds
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .55 + rnd() * .2, z = (rnd() - .5) * .9, h = 1.5 + rnd() * 1.8;
      glass('#1B3550', '#7FD8FF', { power: 1.2 }).box(x, h / 2, z, .24, h, .24, { bevel: 0 });
      glass('#8FB8F0', '#FFFFFF', { glow: .5 }).box(x, h * (.25 + rnd() * .5), z, .34, h * .28, .34, { bevel: .08 });
    }
  } else if (k === 3) { // a stack of tabs
    const tab = (y, turn, x) => { b.push([x, y, 0], [0, turn, 0]); b.sheet([[-1.1, -.55], [-.35, -.55], [-.2, -.85], [.45, -.85], [.6, -.55], [1.1, -.55], [1.1, .75], [-1.1, .75]], 0, .13, { bevel: .03 }); b.pop(); };
    for (let i = 0; i < 5; i++) { glass(i % 2 ? '#1E3F66' : '#274C78', i === 4 ? '#C9FFF6' : '#9CC6FF', { glow: .22, power: 1.1 }); tab(.05 + i * .24, (rnd() - .5) * .7, (rnd() - .5) * .3); }
  } else if (k === 4) { // a broken picture in its frame, leaning
    b.push([0, .85, 0], [-.22, 0, .16]);
    glass('#0F2A40', '#8FA6DA').box(0, 0, 0, 2.1, 1.6, .08, { bevel: 0 });
    glass('#C9D6F5', '#FFFFFF', { glow: .2 }); for (const s of [-1, 1]) b.box(s * 1.08, 0, 0, .14, 1.74, .2, { bevel: .04 }); b.box(0, .84, 0, 2.3, .14, .2, { bevel: .04 }).box(0, -.84, 0, 2.3, .14, .2, { bevel: .04 });
    glass('#3E7FB0', '#C9FFF6', { glow: .4 }).quad([-.95, -.7, .06], [.3, -.7, .06], [-.3, .15, .06], [-.3, .15, .06], { n: [0, 0, 1] });
    glass('#2F6A95', '#C9FFF6', { glow: .4 }).quad([-.1, -.7, .07], [.95, -.7, .07], [.45, -.05, .07], [.45, -.05, .07], { n: [0, 0, 1] });
    glass('#FF9BD6', '#FFFFFF', { glow: .9 }).box(.5, .4, .06, .26, .26, .04, { bevel: 0 });
    b.pop();
  } else if (k === 5) { // key caps, big as boulders
    for (const [x, z, s, tilt] of [[0, 0, 1.3, .12], [1.35, .6, .8, -.3], [-.9, -.9, .6, .4]]) {
      glass('#22395E', '#9CC6FF', { glow: .14 }).push([x, s * .38, z], [tilt, rnd() * 6, tilt * .5]).box(0, 0, 0, s, s * .72, s, { bevel: s * .1, taper: s * .12 });
      glass('#8FB0E0', '#FFFFFF', { glow: .45 }).box(-s * .08, s * .38, 0, s * .28, s * .03, s * .42, { bevel: 0 }).pop();
    }
  } else if (k === 6) { // a patch of tick boxes, some ticked
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = (i - 1) * 1.05, z = (j - .5) * 1.05, y = .06;
      glass('#1D4A66', '#8FF5E1', { glow: .3 }); for (const s of [-1, 1]) b.box(x + s * .34, y, z, .09, .1, .77, { bevel: 0 }).box(x, y, z + s * .34, .59, .1, .09, { bevel: 0 });
      if (rnd() < .45) { glass('#5CF2A5', '#FFFFFF', { glow: 1 }).tube([[x - .2, .16, z], [x - .04, .16, z + .18], [x + .26, .16, z - .22]], .055, 4); }
    }
  } else if (k === 7) { // a loop of cable, left lying
    const loop = Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = t * Math.PI * 4.3; return [Math.cos(a) * (1 - t * .25) + t * .9, .12 + Math.sin(t * Math.PI) * .75 * Math.abs(Math.sin(a * .5)), Math.sin(a) * (1 - t * .25)]; });
    glass('#3A2A70', '#B89CFF', { glow: .25 }).tube(loop, .1, 5);
    glass('#C9D6F5', '#FFFFFF', { glow: .5 }).box(loop[21][0], loop[21][1], loop[21][2], .42, .24, .24, { bevel: .05 });
  } else if (k === 8) { // a text cursor that blinks, as a lamp post
    glass('#203A58', '#8FA6DA').box(0, .06, 0, 1, .12, .4, { bevel: 0 });
    glass('#E4F6FF', '#FFFFFF', { glow: 3 }).box(0, 1.45, 0, .16, 2.6, .16, { bevel: 0 }).box(0, 2.8, 0, .72, .16, .16, { bevel: 0 }).box(0, .2, 0, .72, .16, .16, { bevel: 0 });
  } else { // a pop-up that nobody closed
    glass('#2A2150', '#B89CFF', { glow: .1 }); pole(0, 0, 1, .07);
    b.push([0, 1.75, 0], [-.08, 0, -.07]);
    glass('#1B2448', '#C7B8FF', { glow: .18, power: 1.2 }).box(0, 0, 0, 2, 1.35, .1, { bevel: .05 });
    glass('#6F5BC8', '#FFFFFF', { glow: .35 }).box(0, .54, .07, 1.9, .2, .04, { bevel: 0 });
    glass('#FF6B8A', '#FFFFFF', { glow: .9 }).box(.83, .54, .1, .17, .17, .04, { bevel: 0 });
    glass('#8FF5E1', '#FFFFFF', { glow: .5 }).box(.45, -.4, .09, .65, .22, .04, { bevel: 0 });
    glass('#C9D6F5', '#FFFFFF', { glow: .3 }).box(-.25, .2, .08, 1.2, .08, .02, { bevel: 0 }).box(-.38, .02, .08, .94, .08, .02, { bevel: 0 });
    b.pop();
  }
}

// round [x, z, r] nothing is left lying: the queue of AFTER YOU, the hall of the 42 chairs, DEAR RONI's sheet, the ring
// before the vault
const CLEAR = [[-263, 57, 18], [86, 296, 13], [30, 564, 7], [-392, -14, 10]];

// is this a place for leftovers?
function fits(x, z) {
  if (ledgeOut(x, z) < 3 || keptFree(x, z) || CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) return false;
  const h = heightAt(x, z);
  if (h < 1 || Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3 > .8) return false;
  for (const [px, pz] of Object.values(PLACES)) if (Math.hypot(x - px, z - pz) < 30) return false;
  for (const { w, way } of WAYS) if (along(way, x, z).d < w + 3) return false;
  return true;
}

export function createProps(stage, kit) {
  const B = globalThis.BABYLON;
  const glass = material(stage, 'isle props', VERTEX, thingShader(`
    if(vC.a>2.5) own=body*2.2*step(.45,fract(uTime*.9+h21(floor(vP.xz/6.))));`), { attributes: ['position', 'normal', 'c', 'e', 'q', 'world0', 'world1', 'world2', 'world3'], samplers: ['uKnown'] });
  const all = B.RawTexture.CreateRGBATexture(new Uint8Array([255, 255, 255, 255]), 1, 1, stage.scene, false, false, B.Texture.NEAREST_SAMPLINGMODE);
  glass.setTexture('uKnown', all); // until the land says where you have been
  const rnd = dice(5), kinds = [];
  for (let k = 0; k < KINDS; k++) {
    const b = kit.build();
    shapes(b, k, rnd);
    const mesh = b.done(`isle prop ${k}`, { cast: false });
    mesh.material = glass;
    mesh.alwaysSelectAsActiveMesh = true;
    const here = [];
    for (let i = 0; i < CLUMPS; i++) {
      const cx = (rnd() - .5) * 1240, cz = (rnd() - .5) * 1240;
      for (let j = 0; j < IN_CLUMP; j++) {
        const x = cx + (rnd() - .5) * 30, z = cz + (rnd() - .5) * 30, turn = rnd() * 6.28, size = .75 + rnd() * .6;
        if (fits(x, z)) here.push([x, shown(x, z), z, turn, size]);
      }
    }
    kinds.push({ mesh, all: here, buffer: new Float32Array(EACH[0] * 16), set: false });
    stage.castNow(mesh);
  }
  let at = [1e9, 1e9], level = stage.level, told = false;
  const m = new B.Matrix(), turned = new B.Quaternion(), size = new B.Vector3(), spot = new B.Vector3();
  function fill(x, z) {
    at = [x, z];
    level = stage.level;
    for (const kind of kinds) {
      const near = kind.all.filter(p => Math.abs(p[0] - x) < REACH && Math.abs(p[2] - z) < REACH).slice(0, EACH[level]);
      near.forEach((p, i) => {
        B.Quaternion.RotationAxisToRef(B.Axis.Y, p[3], turned); size.setAll(p[4]); spot.set(p[0], p[1], p[2]);
        B.Matrix.ComposeToRef(size, turned, spot, m); m.copyToArray(kind.buffer, i * 16);
      });
      if (!kind.set) { kind.mesh.thinInstanceSetBuffer('matrix', kind.buffer, 16, false); kind.set = true; } else kind.mesh.thinInstanceBufferUpdated('matrix');
      kind.mesh.thinInstanceCount = near.length;
      kind.mesh.setEnabled(near.length > 0);
    }
    stage.again();
  }
  return {
    update(x, z) {
      const map = !told && globalThis.__game?.world?.land?.knownMap;
      if (map) { glass.setTexture('uKnown', map); told = true; }
      if (Math.hypot(x - at[0], z - at[1]) >= AGAIN || level !== stage.level) fill(x, z);
    },
  };
}
