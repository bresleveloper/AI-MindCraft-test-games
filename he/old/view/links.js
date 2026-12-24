// The links of the net: a beam over each woken place, arcs between all that are awake, and after the fifth one long
// arc across the sea, the Window's lower sash sliding up, and a warmer sky.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOAT, LIBRARY, MONITOR, MOTI, PLACES, RONI, TOWER } from '../world/places.js';
import { col, mat, U, v3 } from './light.js';

// the roof of each place; its arcs start 12 m above
const ROOF = {
  moti: [MOTI.x, MONITOR.y + MONITOR.h / 2, MOTI.z],
  library: [LIBRARY.x, LIBRARY.top, LIBRARY.z],
  jetty: [BOAT.x, 9, BOAT.z - 0.4],
  roni: [RONI.x, 25.9, RONI.z], // above the webcam eye
  darkweb: [TOWER[0].x, TOWER[TOWER.length - 1].y + 1.7, TOWER[0].z],
};
const point = (x, y, z) => new THREE.Vector3(x, y, z);
const anchor = id => point(ROOF[id][0], ROOF[id][1] + 12, ROOF[id][2]);
const clamp = v => Math.max(0, Math.min(1, v));
const SLOTS = 16; // five beams, ten arcs, one across the sea

export function createLinks(scene, sky) {
  const links = []; // { a, b, mesh geometry }
  const tube = (curve, radius, segments, swell) => {
    const g = new THREE.TubeGeometry(curve, segments, radius, 6);
    if (swell) { // thicker as it goes, so that it still shows at the Window
      const at = g.attributes.position, uv = g.attributes.uv;
      for (let v = 0; v < at.count; v++) {
        const c = curve.getPointAt(uv.getX(v)), k = 1 + uv.getX(v) * swell;
        at.setXYZ(v, c.x + (at.getX(v) - c.x) * k, c.y + (at.getY(v) - c.y) * k, c.z + (at.getZ(v) - c.z) * k);
      }
    }
    const n = g.attributes.position.count;
    g.setAttribute('aLink', new THREE.Float32BufferAttribute(new Float32Array(n).fill(links.length), 1));
    g.setAttribute('aLen', new THREE.Float32BufferAttribute(new Float32Array(n).fill(curve.getLength()), 1));
    return g;
  };
  const link = (a, b, curve, radius = 0.17, segments = 90, swell = 0) => links.push({ a, b, g: tube(curve, radius, segments, swell) });
  const arc = (p, q, lift) => new THREE.QuadraticBezierCurve3(p, p.clone().add(q).multiplyScalar(0.5).add(point(0, lift, 0)), q);

  for (const id of PLACES) link(id, id, new THREE.LineCurve3(point(...ROOF[id]), anchor(id)), 0.12, 24);
  PLACES.forEach((a, i) => PLACES.slice(i + 1).forEach(b => {
    const p = anchor(a), q = anchor(b);
    link(a, b, arc(p, q, 14 + p.distanceTo(q) * 0.3));
  }));
  link('sea', 'sea', arc(anchor('jetty'), point(0, 92, -1294), 170), 0.3, 220, 11); // low enough to stay inside the Window's outline

  const uGrow = { value: new Float32Array(SLOTS).fill(-1) }, uBack = { value: new Float32Array(SLOTS) }, uPulse = { value: 0 };
  const mesh = new THREE.Mesh(mergeGeometries(links.map(l => l.g)), mat(
    `attribute float aLink, aLen; uniform float uGrow[${SLOTS}], uBack[${SLOTS}]; varying float vAt, vLen, vGrow, vSea; varying vec3 vW; void main(){ int i=int(aLink+.5);
      vAt=mix(uv.x,1.-uv.x,uBack[i]); vGrow=uGrow[i]; vLen=aLen; vSea=step(14.5,aLink); vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    `varying float vAt, vLen, vGrow, vSea; varying vec3 vW; uniform float uPulse; void main(){ if(vAt>vGrow) discard; float m=vAt*vLen;
      float d=pow(fract(m/13.-uTime*.9),10.), head=exp(-pow((vGrow-vAt)*vLen/5.,2.))*step(vGrow,.999), beat=pow(.5+.5*sin(m*.12-uTime*7.),10.)*uPulse;
      vec3 c=mix(${v3('#CFE4FF')},${v3('#FFD9A0')},vSea)*(.14+d*2.1+head*3.+beat*2.8+vSea*.35); // close to the eye a beam thins away, or it would be a bar across the picture
      gl_FragColor=vec4(c*(1.-.45*uGloom)*smoothstep(3.,16.,distance(vW,cameraPosition)),1.); }`,
    { uGrow, uBack, uPulse }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  // a knot of light where the arcs of a place meet
  const knots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 2),
    new THREE.MeshBasicMaterial({ color: col('#CFE4FF').multiplyScalar(2.2) }), PLACES.length);
  knots.frustumCulled = false;
  scene.add(knots);
  const born = PLACES.map(() => Infinity), m = new THREE.Matrix4();

  const plan = links.map(() => ({ from: Infinity, for: 1 })); // when each link starts to grow, and how long it takes
  const slot = (a, b) => links.findIndex(l => (l.a === a && l.b === b) || (l.a === b && l.b === a));
  let time = 0, end = Infinity;

  const set = () => {
    let any = false;
    plan.forEach((p, i) => {
      const k = clamp((time - p.from) / p.for);
      uGrow.value[i] = time < p.from ? -1 : k * k * (3 - 2 * k);
      any ||= time >= p.from;
    });
    mesh.visible = any;
    PLACES.forEach((id, i) => {
      const age = time - born[i], size = age < 0 ? 0 : 1 + 1.3 * Math.exp(-3 * age) + 0.12 * Math.sin(time * 2.2 + i);
      m.makeScale(size, size, size).setPosition(anchor(id));
      knots.setMatrixAt(i, m);
    });
    knots.instanceMatrix.needsUpdate = true;
    const since = time - end; // the finale
    uPulse.value = since < 0 ? 0 : clamp(since) * (since < 10 ? 1 : Math.max(0.3, 1 - (since - 10) / 4));
    sky.sash(clamp((since - 2) / 4));
    U.uDawn.value = since < 0 ? 0 : clamp(since / 3) * (since < 9 ? 1 : Math.max(0.55, 1 - (since - 9) / 8));
  };
  set();

  return {
    // `awake` is every place that is awake now, this one among them
    wake(id, awake) {
      plan[slot(id, id)] = { from: time, for: 0.5 };
      born[PLACES.indexOf(id)] = time + 0.45;
      for (const other of awake) {
        if (other === id) continue;
        const i = slot(id, other);
        uBack.value[i] = links[i].a === id ? 0 : 1; // it grows out of the place that just woke
        plan[i] = { from: time + 0.5, for: 1.1 };
      }
    },
    finale() {
      end = time + 1.2;
      plan[slot('sea', 'sea')] = { from: end + 0.4, for: 3 };
    },
    update(dt) {
      time += dt;
      set();
    },
    // a still for ?shot=: these places, already linked
    still(awake) {
      awake.forEach((id, n) => this.wake(id, awake.slice(0, n + 1)));
      time += 10;
      set();
    },
  };
}
