// The things you can take, the name over each, the beam over the place to go next (plan step two, section 6), and what
// is left where you rejected one. game.things() and game.traces() say what is out there, this draws it: nothing here
// decides anything. Machines are machines.js's.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { col, createHoops, mat, ring, VS } from '../view/light.js';
import { heightAt } from '../world/land.js';

const UP = 0.9;                        // the middle of a thing over the ground (or the roof, the plate, the jetty)
const RISE = 1.35;                     // and this much more as you come up to it: at .9 m you stand between it and your own eyes
const TURN = (Math.PI * 2) / 12;       // once round in 12 s
const EM = 0.3, EM_PX = 28;            // a name: its size in metres up close; its capitals never under 20 px of a 1080 screen
const FAR = 120;                       // metres: further off a thing is a speck, and is not drawn
const BOAT_TINT = '#5FD4FF';           // the one name with no thing under it (version 3)
const LILAC = '#C9B8FF';               // what you rejected: the dotted ring on its place, and who deleted it
const TRACE = 1.5;                     // m: that ring's radius, clear of a stand
const READ = 15;                       // m from you: its words can be read, and are gone 3 m further off
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---- glass in the thing's colour, with lit edges ----
// aKind: how a part is lit. aEdge: 1 = lit edges of a box (from its uv), 2 = of a triangle (u, v, 1 - u - v)
const GLASS = 0, LIT = 1, DARK = 2, CUT = 3, SEE = 4; // CUT: the stone, two dark lines across its front
const VSP = `attribute vec3 aColor; attribute float aKind, aEdge; varying vec3 vP,vN,vC,vO; varying vec2 vUv; varying float vKind,vEdge;
void main(){ vUv=uv; vC=aColor; vKind=aKind; vEdge=aEdge; vO=position; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`;
const FSP = `varying vec3 vP,vN,vC,vO; varying vec2 vUv; varying float vKind,vEdge;
void main(){
  vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec3 n=normalize(vN);
  float fr=pow(max(1.-abs(dot(V,n)),0.),2.), lit=smoothstep(.2,1.,dot(n,SUN)*.5+.5), front=max(-dot(n,V),0.), k=floor(vKind+.5);
  float pale=smoothstep(.45,.9,dot(vC,vec3(.333)));                                   // a white thing gets a darker body and calmer edges, or it blooms away
  vec3 c=vC*(.16+.24*front+.34*lit+.16*max(n.y,0.))*(1.-.62*pale)+vC*fr*(.9-.45*pale)+sky(reflect(V,n))*(.03+.2*fr)*(1.-.5*pale);
  if(k==1.) c=vC*(1.45-.45*pale);
  if(k==2.) c=vC*(.25+.3*lit);
  if(k==3.) c=vC*(.07+.13*front+.2*lit+.1*max(n.y,0.))+vC*fr*.5;                       // stone: dull, not glass
  if(k==4.) c=vC*(.05+.1*front+.14*lit)+vC*fr*1.6;                                      // thin glass: dark inside, bright rim
  if(vEdge>.5){ float e=vEdge<1.5?min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)):min(min(vUv.x,vUv.y),1.-vUv.x-vUv.y), w=fwidth(e); c+=vC*(1.-smoothstep(w*.6,w*1.6+.008,e))*(k==3.?.3:1.3-.5*pale); }
  if(k==3.&&abs(vO.z)>.05&&abs(vO.x)<.37&&min(abs(vO.y-.17),abs(vO.y+.13))<.04) c=vC*.015;  // two cuts, front and back
  c+=GOLD*(rings(vP.xz)*.25+pool(vP,6.)*.08);
  gl_FragColor=vec4(haze(c,V,dist),k==4.?.7+.3*fr:1.); }`;

function piece(geometry, colour, kind = GLASS, edge = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count, c = col(colour);
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(new Float32Array(n).fill(kind), 1));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(new Float32Array(n).fill(edge), 1));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tube = (bottom, h, top = bottom, around = 10) => new THREE.CylinderGeometry(top, bottom, h, around);
const hoop = (r, thick, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, 5, 32, arc);
const flat = (points, deep) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))),
  { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2);

// metres, round the thing's middle, facing +z
const SHAPES = {
  thumb: tint => [
    piece(box(0.5, 0.6, 0.36, 0.08, -0.17), tint, GLASS, 1),
    ...[-0.32, -0.17, -0.02].map(y => piece(box(0.37, 0.028, 0.378, 0.15, y), tint, DARK)), // the curled fingers
    piece(new THREE.CapsuleGeometry(0.12, 0.26, 4, 14).rotateZ(0.21).translate(-0.045, 0.3, 0), tint),
    piece(box(0.16, 0.5, 0.34, -0.29, -0.22), '#FFE6BC', GLASS, 1),                         // the cuff
  ],
  stone: tint => {
    const g = new THREE.IcosahedronGeometry(0.6, 0).scale(1, 1.5, 0.5), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, i % 3 === 0 ? 1 : 0, i % 3 === 1 ? 1 : 0);
    return [piece(g, tint, CUT, 2)];
  },
  book: tint => [
    piece(box(0.75, 0.95, 0.2), tint, GLASS, 1),
    piece(box(0.085, 0.965, 0.215, -0.34), tint, LIT),       // the spine
    piece(box(0.4, 0.05, 0.215, 0.05, 0.2), tint, LIT),      // a line on the cover
  ],
  tools: tint => [-20, 0, 20].flatMap(deg => {
    const fan = g => g.rotateZ((-deg * Math.PI) / 180).translate(0, -0.4, 0);
    return [
      piece(fan(tube(0.05, 0.8).translate(0, 0.4, 0)), tint),
      piece(fan(hoop(0.085, 0.035, Math.PI * 1.25).translate(-0.085, 0.8, 0)), tint, LIT), // a small hook
    ];
  }),
  hat: tint => [
    piece(tube(0.62, 0.05, 0.62, 40).translate(0, -0.16, 0), tint),
    piece(hoop(0.62, 0.018).rotateX(Math.PI / 2).translate(0, -0.15, 0), tint, LIT),
    piece(tube(0.34, 0.36, 0.3, 32).translate(0, 0.04, 0), tint),
    piece(hoop(0.3, 0.014).rotateX(Math.PI / 2).translate(0, 0.22, 0), tint, LIT),
    piece(new THREE.CylinderGeometry(0.34, 0.352, 0.11, 32, 1, true).translate(0, -0.08, 0), '#1C2F86', DARK), // the navy band
  ].map(g => g.rotateX(0.24)),
  bottle: tint => {
    const profile = [[0, -0.42], [0.17, -0.42], [0.2, -0.38], [0.2, 0.12], [0.18, 0.18], [0.07, 0.28], [0.07, 0.38], [0.092, 0.385], [0.092, 0.43], [0, 0.43]];
    return [ // the paper first: it is drawn first, and seen through the glass
      piece(tube(0.08, 0.42, 0.08, 14).rotateZ(0.17).translate(0, -0.14, 0), '#D9B87F', LIT),
      piece(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24), tint, SEE),
      // lit edges: the lip, the shoulder and the foot
      ...[[0.082, 0.42, 0.018], [0.2, 0.12, 0.012], [0.19, -0.4, 0.016]].map(([r, y, thick]) => piece(hoop(r, thick).rotateX(Math.PI / 2).translate(0, y, 0), tint, LIT)),
    ];
  },
  crate: tint => [
    piece(box(0.9, 0.9, 0.9), tint, GLASS, 1),
    piece(box(0.92, 0.92, 0.14), '#C9A86A', LIT),            // a ribbon both ways, and a bow
    piece(box(0.14, 0.92, 0.92), '#C9A86A', LIT),
    ...[-1, 1].map(k => piece(hoop(0.12, 0.035).rotateY(0.5 * k).translate(0.11 * k, 0.55, 0), '#C9A86A', LIT)),
  ],
  pause: tint => [-0.21, 0.21].map(x => piece(box(0.2, 0.8, 0.2, x), tint, GLASS, 1)),
  file: tint => {
    const sheet = [[-0.35, -0.45], [0.35, -0.45], [0.35, 0.24], [0.14, 0.45], [-0.35, 0.45]];
    return [
      piece(flat(sheet, 0.05), tint),
      piece(flat([[0.14, 0.45], [0.14, 0.24], [0.35, 0.24]], 0.07), '#FFC2D8', LIT),        // the cut corner, folded over
      ...[0.08, -0.08, -0.24].map(y => piece(box(0.46, 0.045, 0.064, -0.02, y), tint, LIT)), // three lines
      ...sheet.map(([ax, ay], i) => {
        const [bx, by] = sheet[(i + 1) % sheet.length];
        return piece(box(Math.hypot(bx - ax, by - ay) + 0.024, 0.024, 0.062).rotateZ(Math.atan2(by - ay, bx - ax))
          .translate((ax + bx) / 2, (ay + by) / 2, 0), tint, LIT);
      }),
    ];
  },
};

// a name, in its tint with a dark edge, that always faces you. Drawn as text, never as markup
function nameplate(text, tint) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const font = '600 64px Bahnschrift, "Segoe UI", sans-serif';
  g.font = font;
  canvas.width = Math.ceil(g.measureText(text).width) + 48;
  canvas.height = 104;
  g.font = font; // a new size forgets it
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 19;
  g.strokeStyle = g.shadowColor = '#04122B';
  g.shadowBlur = 12; // a soft dark halo, so a pale name still reads against the lit library
  g.strokeText(text, canvas.width / 2, 53);
  g.strokeText(text, canvas.width / 2, 53);
  g.shadowBlur = 0;
  g.fillStyle = tint;
  g.fillText(text, canvas.width / 2, 53);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.renderOrder = 7;
  sprite.userData.wide = canvas.width / canvas.height;
  return sprite;
}

export function createProps(scene, { calm = false } = {}) {
  const glassy = mat(VSP, FSP), seeThrough = mat(VSP, FSP, {}, { transparent: true });
  const all = new Map();   // id → a thing: where it is ('world', 'bag' or 'gone'), its mesh, its name, its flight
  const bursts = [];
  const shard = new THREE.TetrahedronGeometry(0.15);
  const dummy = new THREE.Object3D();
  let time = 0, first = true, camera = null;
  const left = new Map();  // id → what is left of a thing you rejected: its place, its words, how far it has come in
  const hoops = createHoops(scene, 2 * 16, { calm });
  const lilac = col(LILAC).multiplyScalar(1.15), dark = col('#04122B');

  // the place beside the wisp where the bag mark is
  const aside = heart => (camera
    ? new THREE.Vector3(-0.98, -0.78, 0).applyQuaternion(camera.quaternion).add(heart)
    : new THREE.Vector3(heart.x - 1, heart.y - 0.8, heart.z));

  // ---- the beam: a column of gold light over the place to go next ----
  const uBeam = { uGrow: { value: 1 }, uShow: { value: 0 } };
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 70, 20, 1, true).translate(0, 35, 0),
    mat(VS, `varying vec3 vP,vN; varying vec2 vUv; uniform float uGrow,uShow; void main(){ vec3 V=normalize(vP-cameraPosition); float h=vUv.y, face=abs(dot(normalize(vN.xz),normalize(V.xz)));
      float a=pow(1.-h,1.1)*(.24+.74*face*face)*(1.+.2*sin(h*150.-uTime*5.))*(1.-smoothstep(uGrow-.06,uGrow,h))*uShow;
      gl_FragColor=vec4(GOLD*1.5,a); }`, uBeam, { transparent: true, depthWrite: false }));
  column.visible = false;
  column.frustumCulled = false;
  scene.add(column);
  let spot = null, wanted = false;

  // words painted on a sprite: out of the world, and off the graphics card
  function unpaint(sprite) {
    scene.remove(sprite);
    sprite.material.map.dispose();
    sprite.material.dispose();
  }

  // the name over a thing. Painted again whenever its words change, as from DECIDE to DONE
  function rename(o, text) {
    if (o.text === text) return;
    if (o.name) unpaint(o.name);
    o.text = text;
    o.name = text ? nameplate(text, o.tint) : null;
    if (o.name) scene.add(o.name);
  }

  function make(t) {
    const o = { id: t.id, tint: t.tint ?? BOAT_TINT, shape: t.shape, mesh: null, name: null, text: null, where: 'world', fly: null, born: first || calm ? 1 : 0, lift: UP, top: 1, rise: 0 };
    o.phase = all.size * 1.9 + 0.5;
    if (t.item && SHAPES[t.shape]) {
      const g = mergeGeometries(SHAPES[t.shape](o.tint));
      g.computeBoundingBox();
      o.lift = Math.max(UP, 0.38 - g.boundingBox.min.y); // the tall stone floats higher, clear of its plinth
      o.top = Math.max(1, g.boundingBox.max.y + 0.36);
      o.mesh = new THREE.Mesh(g, t.shape === 'bottle' ? seeThrough : glassy);
      scene.add(o.mesh);
    }
    return o;
  }

  function burst(from, tint) {
    const mesh = new THREE.InstancedMesh(shard, new THREE.MeshBasicMaterial({ color: col(tint).multiplyScalar(1.7) }), 24);
    mesh.frustumCulled = false;
    scene.add(mesh);
    bursts.push({ mesh, from: from.clone(), t: 0 });
  }

  // flying into your heart (absorb), or to your side (bag)
  function fly(o, dt) {
    const f = o.fly, absorb = f.how === 'absorb';
    f.t += dt;
    const k = Math.min(1, f.t / (absorb ? 0.5 : 0.4)), e = k * k * (3 - 2 * k);
    o.mesh.position.lerpVectors(f.from, absorb ? f.heart : aside(f.heart), e);
    o.mesh.position.y += 0.5 * Math.sin(Math.PI * k);
    o.mesh.scale.setScalar(1 - (absorb ? 0.85 : 0.65) * e);
    o.mesh.rotation.set(0, f.spin + e * Math.PI * 2, 0);
    if (k < 1) return;
    o.fly = null;
    if (absorb) ring(f.heart.x, f.heart.z, 8);
  }

  return {
    // things: game.things(). What has left the list is gone, unless it is still on its way to you
    set(things) {
      const seen = new Set();
      for (const t of things) {
        if (!(t.item && SHAPES[t.shape]) && !(t.label && !t.item && !t.prop)) continue;
        let o = all.get(t.id);
        if (!o) all.set(t.id, (o = make(t)));
        rename(o, t.label || null);
        seen.add(t.id);
        o.where = 'world';
        o.x = t.at[0];
        o.z = t.at[1];
        o.floor = t.y ?? heightAt(o.x, o.z);
        o.name?.position.set(o.x, o.floor + o.lift + o.top + o.rise, o.z);
        if (o.mesh && !o.fly) o.mesh.position.set(o.x, o.floor + o.lift + o.rise, o.z);
      }
      for (const o of all.values()) if (o.where === 'world' && !seen.has(o.id)) o.where = 'gone';
      first = false;
    },
    // how: 'absorb', 'bag' or 'reject'. heart: the wisp's position, followed while the thing flies
    take(id, how, heart) {
      const o = all.get(id);
      if (!o?.mesh) return;
      const carried = o.where === 'bag'; // decided later, from the bag: it starts at your side
      o.where = how === 'bag' ? 'bag' : 'gone';
      o.born = 1;
      o.fly = null;
      if (calm) { if (how === 'absorb') ring(heart.x, heart.z, 8); return; }
      const from = carried ? aside(heart) : o.mesh.position.clone();
      if (how === 'reject') burst(from, o.tint);
      else o.fly = { how, t: 0, from, heart, spin: o.mesh.rotation.y };
    },
    // the middle of a thing that stands in the world (not one you carry or have decided), or null. For the line to you
    spot(id) {
      const o = all.get(id);
      return o?.mesh && o.where === 'world' ? o.mesh.position.clone() : null;
    },
    // list: game.traces(). A dotted ring where you rejected a thing, and the words over it
    traces(list) {
      const gone = new Set(left.keys());
      for (const t of list) {
        gone.delete(t.id);
        const text = t.text.replace(/[\u2066-\u2069]/g, ''); // a name comes wrapped in isolates: a canvas needs none
        const was = left.get(t.id);
        if (was?.text === text) continue;
        if (was) unpaint(was.label);
        const label = nameplate(text, LILAC);
        scene.add(label);
        label.visible = false;
        const y = t.y ?? null;
        left.set(t.id, { x: t.at[0], z: t.at[1], y, floor: y ?? heightAt(...t.at), text, label, born: was?.born ?? (calm ? 1 : 0), rise: 0 });
      }
      for (const id of gone) { unpaint(left.get(id).label); left.delete(id); }
    },
    // the names over things and over what you rejected, for screen.js to keep apart
    names: () => [...[...all.values()].filter(o => o.name).map(o => ({ id: o.id, sprite: o.name })),
      ...[...left].map(([id, o]) => ({ id: `trace:${id}`, sprite: o.label }))],
    // [x, z] of the place to go next, or null for none
    beam(to) {
      wanted = !!to;
      if (!to || (spot && Math.hypot(to[0] - spot[0], to[1] - spot[1]) < 0.5)) return;
      spot = [to[0], to[1]];
      column.position.set(spot[0], Math.max(0, heightAt(...spot)), spot[1]);
      uBeam.uGrow.value = calm ? 1 : 0;
    },
    // s: the walker, drawn between two steps
    update(s, dt, view) {
      camera = view;
      time += dt;
      const px = (2 * Math.tan((view.fov * Math.PI) / 360) * EM_PX) / 1080; // metres for EM_PX, per metre away
      for (const o of all.values()) {
        const here = o.where === 'world', away = Math.hypot(s.x - o.x, s.z - o.z);
        if (o.fly) fly(o, dt);
        else if (here) {
          const near = o.mesh && Math.abs(s.y - o.floor) < 3.5 ? 1 - sm(3, 6, away) : 0; // not through the library roof
          o.rise = calm ? RISE * near : damp(o.rise, RISE * near, 7, dt);
          if (o.mesh) {
            o.born = Math.min(1, o.born + dt / 0.4); // what appears later (the file) grows in
            const bob = calm ? 0 : 0.08 * Math.sin(time * 2.1 + o.phase);
            const shake = !calm && o.shape === 'crate' && (time + o.phase) % 3 < 0.4 ? Math.sin(time * 48) : 0;
            o.mesh.position.set(o.x + 0.04 * shake, o.floor + o.lift + o.rise + bob, o.z);
            o.mesh.rotation.set(0, calm ? 0.4 : time * TURN + o.phase, 0.09 * shake);
            o.mesh.scale.setScalar(o.born);
          }
          o.name?.position.set(o.x, o.floor + o.lift + o.top + o.rise, o.z);
        }
        if (o.mesh) o.mesh.visible = !!o.fly || (here && away < FAR);
        if (o.name) {
          const d = view.position.distanceTo(o.name.position), shown = here ? 1 - sm(40, 50, d) : 0;
          o.name.visible = shown > 0.01;
          o.name.material.opacity = shown;
          const high = Math.max(EM, px * d) * (104 / 64);
          o.name.scale.set(high * o.name.userData.wide, high, 1);
        }
      }

      hoops.clear();
      for (const o of left.values()) { // it comes in as the burst goes
        o.born = Math.min(1, o.born + dt / 0.6);
        hoops.add(o.x, o.z, TRACE, dark, 0.7 * o.born, { y: o.y, thick: 0.13 }); // a dark bed, or lilac is lost on the bright ground
        hoops.add(o.x, o.z, TRACE, lilac, o.born, { y: o.y, thick: 0.075, dashes: 20 });
        const away = Math.hypot(s.x - o.x, s.z - o.z), shown = (1 - sm(READ, READ + 3, away)) * o.born;
        const near = Math.abs(s.y - o.floor) < 3.5 ? RISE * (1 - sm(3, 6, away)) : 0; // the words rise as a thing does
        o.rise = calm ? near : damp(o.rise, near, 7, dt);
        o.label.visible = shown > 0.01;
        o.label.material.opacity = shown;
        o.label.position.set(o.x, o.floor + UP + o.rise, o.z);
        const high = Math.max(EM, px * view.position.distanceTo(o.label.position)) * (104 / 64);
        o.label.scale.set(high * o.label.userData.wide, high, 1);
      }
      hoops.done();

      const near = spot && Math.hypot(s.x - spot[0], s.z - spot[1]) < 9;
      uBeam.uShow.value = damp(uBeam.uShow.value, wanted && !near ? 1 : 0, 10, dt);
      uBeam.uGrow.value = Math.min(1, uBeam.uGrow.value + dt / 0.6);
      column.visible = uBeam.uShow.value > 0.01;

      for (let i = bursts.length - 1; i >= 0; i--) { // 24 sparks, out a little and down
        const b = bursts[i];
        b.t += dt;
        if (b.t >= 0.6) {
          scene.remove(b.mesh);
          b.mesh.material.dispose();
          b.mesh.dispose();
          bursts.splice(i, 1);
          continue;
        }
        const out = 1.1 * (1 - Math.exp(-7 * b.t));
        for (let n = 0; n < 24; n++) {
          const up = 1 - (2 * (n + 0.5)) / 24, r = Math.sqrt(1 - up * up), a = n * 2.39996;
          dummy.position.set(b.from.x + out * r * Math.cos(a), b.from.y + out * up * 0.8 - 3.6 * b.t * b.t, b.from.z + out * r * Math.sin(a));
          dummy.rotation.set(a + b.t * 9, a * 2, 0);
          dummy.scale.setScalar((1 - b.t / 0.6) * (0.8 + (n % 3) * 0.3));
          dummy.updateMatrix();
          b.mesh.setMatrixAt(n, dummy.matrix);
        }
        b.mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
