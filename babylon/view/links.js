// The links of the net (docs\plan-babylon-digital.md, 2.3 and 2.5). The ways themselves show what is awake: this says how
// bright the strand of each place is (stage.now.ways) and which strand leads to NEXT (stage.now.lead); view\land.js draws
// them. It draws nothing until the ending: then pulses run along all ways to the jetty and over the sea to the Window,
// which opens to a dawn. They lie flat, one mesh of strips along the ways: nothing of it stands in the sky.
//   createLinks(stage, kit, sky, { calm }) → { wake(id, awake), finale(), update(walker, dt) }
import { leads, shown, TINT, WAYS } from '../world/net.js';
import { JETTY } from '../world/places.js';
import { material } from './shade.js';

const DIM = .45;            // a strand whose place you have not been to; 1 when you have
const NEAR = 12;            // m from the end of its own way: the places that do not wake of themselves are then known
const BYFOOT = ['cloud', 'market', 'plates'];
const SPEED = 125;          // how fast the first light of the ending comes down the ways, m/s
const FAR = 60;             // over the sea it speeds up: a metre is worth less the further out (FAR * ln(1 + m / FAR))
const WINDOW = -1296;       // z of the Window's foot
const clamp = v => Math.max(0, Math.min(1, v));

const VERTEX = `precision highp float; attribute vec3 position, aSide, aInfo;
uniform mat4 viewProjection; uniform highp vec3 uEye; varying vec3 vInfo; varying vec3 vP;
void main(){
  float half_=length(aSide), far=length(uEye-position); // never thinner than a few px, however far off
  vP=position+aSide/half_*max(half_,far*mix(.0022,.0045,aInfo.z))*aInfo.x; vInfo=aInfo; // the sea's is wider: it runs into gold
  gl_Position=viewProjection*vec4(vP,1.);
  vec4 near=viewProjection*vec4(vP+normalize(uEye-vP)*.6,1.); gl_Position.z=near.z/near.w*gl_Position.w; // over the lips of the steps
}`;
// vInfo: across (-1 to 1), metres to the jetty along the ways (under 0 past its land end), 1 over the sea
const FRAGMENT = `
uniform float uSince, uFront, uStill; varying vec3 vInfo; varying vec3 vP;
float comet(float q, float long_){ return q<0.?0.:exp(-q/long_)*smoothstep(0.,.5,q); } // its head at q = 0, its tail behind it
void main(){
  float a=abs(vInfo.x), core=1.-smoothstep(.1,.34,a), glow=exp(-4.*a*a)*(1.-smoothstep(.75,1.,a)), sea=vInfo.z, b=0.;
  if(uStill>.5) b=.7*sat(uSince/2.);
  else if(vInfo.y>=uFront) b=mix(.14,.55,sea)+comet(mod(vInfo.y+uSince*26.,18.),3.5)*(1.+sea)+1.5*exp(-(vInfo.y-uFront)/5.);
  if(b<.004) discard;
  vec3 c=GOLD*(core*2.6+glow*.7)*b*exp(-length(vP-uEye)/2600.);
  gl_FragColor=vec4(c,sat(core*b*.55));
}`;

// how far each corner of the ways is from the jetty, along the ways (they make a tree)
function fromJetty() {
  const key = p => `${p[0]},${p[1]}`, next = new Map(), end = key(WAYS.find(w => w.id === 'jetty').way.at(-1));
  const join = (p, q, l) => { if (!next.has(p)) next.set(p, []); next.get(p).push([q, l]); };
  for (const { way } of WAYS) for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    join(key(a), key(b), l);
    join(key(b), key(a), l);
  }
  const far = new Map([[end, 0]]), todo = [end];
  while (todo.length) {
    const at = todo.shift();
    for (const [to, l] of next.get(at)) if (!far.has(to)) { far.set(to, far.get(at) + l); todo.push(to); }
  }
  return p => far.get(key(p));
}

// the strips: along every way on the drawn land, along the jetty, and over the sea to the Window. longest: metres from the
// jetty to the far end of the ways
function strips(B, scene) {
  const positions = [], sides = [], infos = [], indices = [], far = fromJetty();
  let longest = 0;
  // points: [x, y, z, metres to the jetty]
  function strip(points, half, sea = 0) {
    const o = positions.length / 3;
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz) || 1;
      for (const across of [-1, 1]) {
        positions.push(p[0], p[1], p[2]);
        sides.push((-tz / l) * half, 0, (tx / l) * half);
        infos.push(across, p[3], sea);
      }
      if (i) indices.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2 - 1, o + i * 2 + 1, o + i * 2);
    });
  }
  for (const { way } of WAYS) {
    const points = [];
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1], [bx, bz] = way[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .3);
      const from = far(way[i - 1]), to = far(way[i]);
      longest = Math.max(longest, from, to);
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const t = j / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        points.push([x, shown(x, z) + .07, z, from + (to - from) * t]);
      }
    }
    strip(points, .5);
  }
  const { x, from, planks, top } = JETTY, end = from - planks + 1;
  strip(Array.from({ length: planks }, (_, i) => [x, top + .07, from - i, -i]), .55);
  const sea = end - WINDOW, last = FAR * Math.log(1 + sea / FAR);
  strip(Array.from({ length: Math.ceil(last / 2) + 1 }, (_, i) => {
    const warped = Math.min(last, i * 2), t = (FAR * (Math.exp(warped / FAR) - 1)) / sea;
    return [x * (1 - t) ** 3, .15, end - sea * t, -(planks - 1) - warped]; // bending into the road of light
  }), .6, 1);
  const mesh = new B.Mesh('links', scene), data = new B.VertexData();
  Object.assign(data, { positions, indices });
  data.applyToMesh(mesh);
  mesh.setVerticesData('aSide', sides, false, 3);
  mesh.setVerticesData('aInfo', infos, false, 3);
  return { mesh, longest };
}

export function createLinks(stage, kit, sky, { calm = false } = {}) {
  const B = globalThis.BABYLON;
  const { mesh, longest } = strips(B, stage.scene);
  mesh.material = material(stage, 'links', VERTEX, FRAGMENT, {
    attributes: ['position', 'aSide', 'aInfo'], uniforms: ['uSince', 'uFront', 'uStill'], blend: B.Constants.ALPHA_PREMULTIPLIED,
  });
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  mesh.setEnabled(false);

  const ends = BYFOOT.map(id => [id, WAYS.find(w => w.to.length === 1 && w.to[0] === id).way.at(-1)]);
  const woken = new Map(); // place → when
  const ways = {};
  let time = 0, began = Infinity, dawned = false, goal = '', lead = null;

  return {
    // `awake` is every place that is awake now, this one among them
    wake(id, awake = []) {
      for (const other of awake) if (!woken.has(other)) woken.set(other, -99);
      woken.set(id, time);
    },
    finale() {
      if (began === Infinity) began = time; // once: a second call would shut the Window
    },
    update(s, dt) {
      time += dt;
      for (const [id, [x, z]] of ends) if (!woken.has(id) && Math.hypot(s.x - x, s.z - z) < NEAR) woken.set(id, time);
      const since = time - began; // -Infinity before the ending
      for (const id in TINT) {
        const at = woken.get(id);
        const own = at === undefined ? DIM : 1 + (calm ? 0 : .5 * Math.exp(-1.4 * (time - at))); // it flares as it wakes
        ways[id] = since < 0 ? own : Math.max(own, DIM + .9 * clamp(since / 2));
      }
      const to = stage.now.goal, key = to ? `${to[0]},${to[1]}` : '';
      if (key !== goal) {
        goal = key;
        lead = to ? leads(to) : null;
      }
      stage.now.ways = ways;
      stage.now.lead = lead;

      if (since < 0) return;
      sky.sash(clamp((since - 3.2) / 4));
      if (since >= 1.2 && !dawned) {
        dawned = true;
        stage.mood('dawn', 4); // in the game play.js asks for the same
      }
      if (since < .4) return;
      mesh.setEnabled(true);
      const m = mesh.material;
      m.setFloat('uSince', since - .4);
      m.setFloat('uFront', longest - SPEED * (since - .4));
      m.setFloat('uStill', calm ? 1 : 0);
    },
  };
}
