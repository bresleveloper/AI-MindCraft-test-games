// The avatar: a wisp of light with your name inside (plan section 4; the design is our own).
// A clear heart with the words in it, threads of data round it, a dotted white mark for each thing it has not got yet.
// Lifted from the look test. walk.js moves a point on the ground; everything here floats above that point.
// In the game the dotted marks fill with gold as it grows: parts(), from the rules' hud. anchor() says where each mark
// is, for the lines and words that point at it; bright() shows the marks in full; laugh() is three quick squashes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { col, mat, U, v3, VS } from './light.js';

export const HOVER = 1.15, HEART = 0.7;   // the heart's middle above the ground point, and its radius
const SMALL = 0.78, LOW = 0.6;            // while it waits for a name: small, dim, lying on the hill
const AFLOAT = 0.45;                      // in the sea the heart rides no lower than this, so the water is under its words
const SECOND = 'the AI Agent';
// The name in metres (the heart is 1.4 across). Its letters stay about 18 px or more on a 1080 screen: a long
// name is squeezed a little, and if that is not enough it takes two lines rather than getting smaller than LEAST.
const WIDE = 1.2, BIG = 0.25, PAIR = 0.24, LEAST = 0.24, THIN = 0.8;
const RTL = /^[^\p{L}]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// what a mark waits for before it fills (the thing is still on its way to you), and how much your light jumps
const WAIT = { mind: 0.5, bag: 0.4, tools: 0, rules: 0.5 }, FLARE = { mind: 1, bag: 0.45, tools: 0.55, rules: 0.45 };
// where the marks sit, from the heart, in the plane that faces you: your first rule, four in your mind, two tools, the bag
const AT = {
  rule: [[0, 0.4, 0.1]],
  mind: [-0.72, -0.24, 0.24, 0.72].map(a => [Math.sin(a) * 1.06, Math.cos(a) * 1.06, 0]),
  tool: [[-1.12, -0.08, 0], [1.12, -0.08, 0]],
  bag: [[-0.98, -0.78, 0]],
};
const HOP = 0.18, HOPS = 3; // a laugh: seconds for each squash, and how many

const soft = { transparent: true, depthWrite: false };
const shine = { ...soft, blending: THREE.AdditiveBlending };
// adds most to what is dark and little to what is bright, so bright ground keeps its lines
const screen = { ...soft, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor };
// always turned to the camera, built round the heart
const FACE = `uniform vec3 uHeart; uniform float uSize; uniform vec2 uSquash; varying vec2 vUv; void main(){ vUv=uv; vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  gl_Position=projectionMatrix*viewMatrix*vec4(uHeart+(r*position.x*uSquash.x+u*position.y*uSquash.y+normalize(cameraPosition-uHeart)*position.z)*uSize,1.); }`;

// the words: the name, then the English line, so a right-to-left name never mixes with it. Drawn as text, never as markup.
function writing() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext('2d'), PX = 1024 / 1.36;
  const font = em => `600 ${em * PX}px Bahnschrift, "Segoe UI", sans-serif`;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const wide = text => { g.font = font(1); return g.measureText(text).width / PX; }; // metres, at a size of 1
  const fits = widest => WIDE / Math.max(1e-6, widest * THIN);                      // the biggest size that fits
  const rowsOf = name => {
    if (fits(wide(name)) >= LEAST) return [name];
    const letters = Array.from(new Intl.Segmenter().segment(name), s => s.segment);
    const cuts = letters.slice(1).map((_, i) => ({
      rows: [letters.slice(0, i + 1).join('').trim(), letters.slice(i + 1).join('').trim()],
      space: letters[i] === ' ' || letters[i + 1] === ' ',
    })).map(c => ({ ...c, widest: Math.max(...c.rows.map(wide)) })).sort((a, b) => a.widest - b.widest);
    if (!cuts.length) return [name];
    return (cuts.find(c => c.space && fits(c.widest) >= LEAST) ?? cuts[0]).rows; // between words if it can
  };
  return {
    texture,
    draw(name, written, caret) {
      g.clearRect(0, 0, 1024, 512);
      const rtl = RTL.test(name);
      g.direction = rtl ? 'rtl' : 'ltr';
      g.textAlign = 'center';
      const rows = rowsOf(name), two = rows.length > 1, widest = Math.max(...rows.map(wide));
      const em = Math.min(two ? PAIR : BIG, fits(widest)), squeeze = Math.min(1, WIDE / Math.max(1e-6, widest * em));
      g.font = font(em);
      g.fillStyle = '#FFF8EA';
      rows.forEach((row, i) => {
        g.save();
        g.translate(512, two ? [200, 345][i] : 250);
        g.scale(squeeze, 1);
        g.fillText(row, 0, 0);
        if (caret && i === rows.length - 1) {
          const half = g.measureText(row).width / 2;
          g.fillRect(rtl ? -half - 22 : half + 12, -0.74 * em * PX, 10, 0.86 * em * PX);
        }
        g.restore();
      });
      g.direction = 'ltr';
      g.textAlign = 'left';
      g.font = font(0.185);
      g.fillStyle = '#FFDDA6';
      g.fillText(SECOND.slice(0, written), 512 - g.measureText(SECOND).width / 2, two ? 474 : 424);
      texture.needsUpdate = true;
    },
  };
}

// rows of small dashes that circle the heart, and stream behind it along the way it came
function threadRows() {
  const g = new THREE.InstancedBufferGeometry(), pos = [], index = [], SEG = 48, ROWS = 9;
  for (let i = 0; i <= SEG; i++) pos.push(i / SEG, -1, 0, i / SEG, 1, 0);
  for (let i = 0; i < SEG; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.instanceCount = ROWS;
  const aU = [], aV = [], aK = [];
  for (let i = 0; i < ROWS; i++) {
    const polar = Math.acos(1 - (2 * (i + 0.5)) / ROWS), az = i * 2.39996;
    const n = new THREE.Vector3(Math.sin(polar) * Math.cos(az), Math.cos(polar), Math.sin(polar) * Math.sin(az));
    const u = new THREE.Vector3(0.3, 1, 0.2).cross(n).normalize(), v = n.clone().cross(u);
    aU.push(u.x, u.y, u.z);
    aV.push(v.x, v.y, v.z);
    aK.push(i * 1.7, (i % 2 ? 1 : -1) * (2.4 + (i % 3) * 0.7), 0.6 + (i % 4) * 0.13, i * 0.37);
  }
  g.setAttribute('aU', new THREE.InstancedBufferAttribute(new Float32Array(aU), 3));
  g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(aV), 3));
  g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(aK), 4));
  return g;
}

export function createAgent(scene, { calm = false } = {}) {
  const wisp = new THREE.Group(); // its heart
  scene.add(wisp);
  const past = Array.from({ length: 8 }, () => new THREE.Vector3()); // where the heart was 0, .05 ... .35 s ago, from where it is
  const H = { uHeart: { value: wisp.position }, uPast: { value: past }, uSize: { value: 1 }, uLit: { value: 1 }, uOpen: { value: 1 }, uSquash: { value: new THREE.Vector2(1, 1) } };
  const part = (geometry, material, order, up = wisp) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    up.add(mesh);
    return mesh;
  };
  const text = writing();

  // the glow round it, the glass heart, the words
  part(new THREE.PlaneGeometry(5, 5), mat(FACE, `varying vec2 vUv; uniform float uLit; void main(){ float r=length(vUv-.5)*5.;
    float a=exp(-pow(max(r-.68,0.)/.4,1.1))*.3*smoothstep(.6,.72,r)*(1.-smoothstep(1.2,2.5,r))*smoothstep(.27,.44,vUv.y)*uLit*uNear; gl_FragColor=vec4(GOLD*1.1*a,a); }`, H, { ...screen, depthTest: false }), 1);
  const ball = part(new THREE.SphereGeometry(HEART, 48, 32), mat(VS, `varying vec3 vP,vN; uniform float uLit; void main(){ float f=clamp(1.-abs(dot(normalize(vP-cameraPosition),normalize(vN))),0.,1.);
    vec3 c=${v3('#1C0F04')}+(GOLD*(.22*f*f+2.4*pow(f,5.))+vec3(1.,.95,.85)*smoothstep(.84,.96,f)*1.3)*uLit*mix(.45,1.,uNear); gl_FragColor=vec4(c,mix(.9,1.,f)); }`, { uLit: H.uLit }, soft), 2);
  part(new THREE.PlaneGeometry(1.36, 0.68).translate(0, -0.03, 0.12), mat(FACE, `varying vec2 vUv; uniform sampler2D uMap; void main(){ vec4 t=texture2D(uMap,vUv); gl_FragColor=vec4(t.rgb/max(t.a,.01)*.98,t.a); }`,
    { ...H, uMap: { value: text.texture } }, soft), 3);

  // threads: no thread ever crosses the words
  part(threadRows(), mat(`attribute vec3 aU,aV; attribute vec4 aK; uniform vec3 uHeart,uPast[8]; uniform float uTime,uOpen,uSize; uniform vec2 uSquash; varying vec2 vS; varying float vSeed,vClear;
    vec3 at(float s){ float a=aK.x+uTime*1.3*sign(aK.y)+aK.y*s, run=clamp(length(uPast[7])/3.,0.,1.), g=min(s*aK.z*7.,6.99); int i=int(g); vec3 back=mix(uPast[i],uPast[i+1],fract(g));
      return uHeart+(aU*cos(a)+aV*sin(a))*(.8+.62*s*(1.-run)+.05*run*s)*mix(.5,1.,uOpen)*uSize*uSquash.xyx+back-vec3(0.,run*s*s*.5,0.); }
    void main(){ float s=position.x, far=distance(cameraPosition,uHeart); vec3 p=at(s), q=at(s+.02), see=normalize(cameraPosition-uHeart), o=p-uHeart;
      p+=normalize(cross(q-p,normalize(cameraPosition-p)))*position.y*.062*pow(max(1.-s,0.),.5);
      float front=dot(o,see); vClear=smoothstep(.66,.8,length(o-see*front)/uSize*far/max(far-front,1.)); vS=position.xy; vSeed=aK.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  `varying vec2 vS; varying float vSeed,vClear; uniform float uOpen,uLit; void main(){ float d=fract(vS.x*13.-uTime*1.5+vSeed*5.), data=smoothstep(.22,.3,d)*(1.-smoothstep(.9,.98,d));
    gl_FragColor=vec4(mix(vec3(1.,.9,.72),GOLD,vS.x)*mix(1.1,2.4,uNear*uNear),(1.-vS.y*vS.y)*pow(max(1.-vS.x,0.),.7)*mix(.2,1.,data)*vClear*uOpen*uLit); }`,
  H, { ...soft, side: THREE.DoubleSide }), 4); // laid over the land, not added to it: gold stays gold on bright ground

  // what it has not got yet: brain, memory, tools, bag
  const marks = new THREE.Group();
  wisp.add(marks);
  const uFade = { value: 1 };
  // uGold: 0 is dashed white, "you have not got it yet"; 1 is a whole ring of gold
  const dashes = n => mat(VS, `varying vec2 vUv; uniform float uN,uFade,uGold; void main(){ if(fract(vUv.x*uN+uTime*.15)>.55+uGold) discard; gl_FragColor=vec4(mix(${v3('#E8F6FF')}*mix(.9,1.25,uNear),GOLD*1.8,uGold),uFade); }`,
    { uN: { value: n }, uFade, uGold: { value: 0 } }, soft);
  const backing = new THREE.MeshBasicMaterial({ color: col('#0A1A44'), ...soft, opacity: 0.5 });
  const rims = [], fills = []; // in the order: your first rule, four in your mind, two tools, the bag
  const inside = (geometry, x, y) => { // the gold that goes in a mark, all of them in one mesh
    const n = geometry.attributes.position.count;
    geometry.setAttribute('aMark', new THREE.Float32BufferAttribute(new Float32Array(n).fill(fills.length), 1));
    geometry.setAttribute('aAt', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [x, y]).flat(), 2));
    fills.push(geometry);
  };
  const hoop = (r, n, x, y, z = 0) => {
    part(new THREE.TorusGeometry(r, 0.027, 6, 40).translate(x, y, z - 0.02), backing, 5, marks);
    rims.push(part(new THREE.TorusGeometry(r, 0.0135, 6, 48).translate(x, y, z), dashes(n), 6, marks).material.uniforms.uGold);
    inside(new THREE.CircleGeometry(r * 0.9, 32).translate(x, y, z - 0.005), x, y);
  };
  const glint = part(new THREE.PlaneGeometry(1, 1).translate(0, 0.4, 0.1), mat(FACE, `varying vec2 vUv; uniform float uFade; void main(){ gl_FragColor=vec4(GOLD,exp(-dot(vUv-.5,vUv-.5)*60.)*.45*uFade); }`, { ...H, uFade }, shine), 3);
  const spark = new THREE.MeshBasicMaterial({ color: col('#FFE2B0').multiplyScalar(6), ...soft });
  part(new THREE.SphereGeometry(0.05, 14, 10).translate(0, 0.4, 0.1), spark, 6, marks);
  hoop(0.165, 14, ...AT.rule[0]); // brain
  for (const at of AT.mind) hoop(0.1, 9, ...at); // memory
  for (const at of AT.tool) hoop(0.16, 14, ...at); // tools
  const [bx, by] = AT.bag[0];
  const bag = new THREE.CatmullRomCurve3([[-0.07, 0.13], [0.07, 0.13], [0.06, 0.07], [0.17, -0.04], [0.13, -0.15], [-0.13, -0.15], [-0.17, -0.04], [-0.06, 0.07]]
    .map(([a, b]) => new THREE.Vector3(a + bx, b + by, 0)), true, 'catmullrom', 0.4);
  part(new THREE.TubeGeometry(bag, 60, 0.027, 6, true), backing, 5, marks);
  rims.push(part(new THREE.TubeGeometry(bag, 60, 0.0135, 6, true), dashes(15), 6, marks).material.uniforms.uGold);
  inside(new THREE.ShapeGeometry(new THREE.Shape(bag.getSpacedPoints(48).map(p => new THREE.Vector2(p.x, p.y)))), bx, by);

  // a round mark grows from its middle: a tool fills it, a rule and what is in your mind stay a dot in the ring, the sign
  // that "for ever" has on the cards. The bag fills from the bottom, a third for each thing in it
  const uGrow = { value: new Float32Array(8) };
  const gold = part(mergeGeometries(fills), mat(
    'attribute float aMark; attribute vec2 aAt; uniform float uGrow[8]; varying float vUp, vMark; void main(){ vMark=aMark; vUp=position.y-aAt.y; float g=aMark>6.5?1.:uGrow[int(aMark+.5)]*(aMark>4.5?1.:.56); gl_Position=projectionMatrix*modelViewMatrix*vec4(aAt+(position.xy-aAt)*g,position.z,1.); }',
    // one thing: a third of the way up its body. Two: half. Three: all of it, neck too
    'varying float vUp, vMark; uniform float uGrow[8], uFade; void main(){ float l=uGrow[7]; if(vMark>6.5&&vUp>-.15+.22*l+.07*smoothstep(.67,1.,l)) discard; gl_FragColor=vec4(GOLD*1.3,.88*uFade); }',
    { uGrow, uFade }, soft), 5.5, marks);
  gold.visible = false;

  // ---- how it moves ----
  let name = '', awake = true, typing = false, written = SECOND.length, writeClock = 0, drawn = null;
  let time = 0, rise = null, dip = 0, dipV = 0, squash = 0, squashV = 0, still = 0, fade = 1, size = 1, hover = HOVER, lit = 1, open = 1, pulse = 0;
  let full = false, giggle = Infinity; // bright(): the marks in full. giggle: seconds since it began to laugh
  const trailing = []; // [time, x, y, z] of the heart, the last .4 s
  const asked = { mind: 0, bag: 0, tools: 0, rules: 0 }, shown = { ...asked };
  let due = [], flare = 0;

  function grow(dt) {
    for (const d of due) if (time >= d.at) { shown[d.key] = d.value; if (d.more) flare = Math.max(flare, FLARE[d.key] * (calm ? 0.4 : 1)); }
    due = due.filter(d => time < d.at);
    flare = Math.max(0, flare - dt / 0.9);
    const to = [shown.rules > 0, shown.mind > 0, shown.mind > 1, shown.mind > 2, shown.mind > 3, shown.tools > 0, shown.tools > 1, Math.min(3, shown.bag) / 3];
    to.forEach((target, i) => {
      const g = damp(uGrow.value[i], Number(target), 9, dt);
      uGrow.value[i] = g < 0.004 ? 0 : g;
      rims[i].value = Math.min(1, uGrow.value[i] * 3);
    });
    gold.visible = uGrow.value.some(g => g > 0);
  }

  function dress(flicker) {
    const caret = typing && Math.floor(time * 2) % 2 === 0;
    const key = `${name}|${written}|${caret}`;
    if (key !== drawn) { drawn = key; text.draw(name, written, caret); }
    H.uSize.value = size * (1 + 0.05 * pulse + 0.16 * flare);
    H.uLit.value = lit * flicker * (1 + 0.8 * flare);
    H.uOpen.value = open;
    U.uMine.value = awake ? flicker * (1 + 1.5 * flare) : 0.4;
    uFade.value = fade;
    backing.opacity = 0.5 * fade;
    spark.opacity = fade;
    marks.visible = glint.visible = fade > 0.02;
    const { x, y } = H.uSquash.value;
    marks.scale.set(size * x, size * y, size);
  }
  function shape(vx, vz, up) {
    const v = Math.hypot(vx, vz), k = clamp(v / 14.5, 0, 1), sq = clamp(squash, -0.2, 0.25);
    const { x, y } = H.uSquash.value; // a laugh
    if (v > 0.5) ball.rotation.y = Math.atan2(vx, vz);
    ball.scale.set(size * (1 - 0.05 * k + 0.5 * sq) * x, size * (1 - sq + 0.1 * up) * y, size * (1 + 0.15 * k + 0.5 * sq) * x);
  }

  return {
    position: wisp.position,
    // s: the walker's state, drawn between two steps
    update(s, dt) {
      time += dt;
      // over a step it rises softly, but never so late that it touches
      rise = rise === null || !s.ground || s.y < rise ? s.y : Math.max(s.y - 0.3, damp(rise, s.y, 14, dt));
      for (let i = 0, h = dt / 4; i < 4; i++) { // springs: the dip of a landing, the gather of a leap
        dipV += (-140 * dip - 11 * dipV) * h;
        dip += dipV * h;
        squashV += (-220 * squash - 16 * squashV) * h;
        squash += squashV * h;
      }
      size = damp(size, awake ? 1 : SMALL, 6, dt);
      hover = damp(hover, awake ? HOVER : LOW, 4, dt);
      open = damp(open, awake ? 1 : 0, 3.5, dt);
      lit = damp(lit, awake ? 1 : Math.min(0.9, 0.45 + 0.045 * Array.from(name).length), 8, dt);
      pulse = damp(pulse, 0, 8, dt);
      still = s.ground && s.speed < 0.2 ? still + dt : 0;
      fade = damp(fade, !awake ? 0 : full || still > 1 ? 1 : 0.35, 6, dt);
      if (calm && full && awake) fade = 1;
      giggle += dt;
      const hop = giggle < HOP * HOPS ? Math.sin((Math.PI * (giggle % HOP)) / HOP) : 0;
      H.uSquash.value.set(1 + 0.14 * hop, 1 - 0.22 * hop);
      if (awake && written < SECOND.length) {
        writeClock += dt;
        written = Math.min(SECOND.length, Math.floor(writeClock / 0.05));
      }

      const bob = calm ? 0 : 0.03 * Math.sin((time * Math.PI * 2) / 2.2);
      wisp.position.set(s.x, Math.max(rise + hover, AFLOAT) + bob - dip, s.z);

      // the threads follow the path it really took
      const last = trailing[trailing.length - 1];
      if (last && Math.hypot(s.x - last[1], s.z - last[3]) > 3) trailing.length = 0; // it was put somewhere else
      trailing.push([time, wisp.position.x, wisp.position.y, wisp.position.z]);
      while (trailing.length > 2 && trailing[1][0] < time - 0.4) trailing.shift();
      for (let i = 0, k = trailing.length - 1; i < 8; i++) {
        const t = time - i * 0.05;
        while (k > 0 && trailing[k - 1][0] >= t) k--;
        const b = trailing[k], a = trailing[Math.max(0, k - 1)];
        const u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 1;
        past[i].set(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u).sub(wisp.position);
      }

      shape(s.vx, s.vz, s.ground ? 0 : clamp(Math.abs(s.vy) / 14, 0, 1));
      const flicker = s.depth > 0.35 ? (calm ? 0.8 : 0.7 + 0.3 * Math.abs(Math.sin(time * 23) * Math.sin(time * 7.3))) : 1;
      grow(dt);
      dress(flicker);
    },
    // what you have now (hud.parts): things in your mind and your bag, tools, rules. New gold comes with a jump of light
    parts(now) {
      for (const key of Object.keys(asked)) {
        const value = now[key] ?? 0, more = value > asked[key];
        if (value === asked[key]) continue;
        asked[key] = value;
        due = due.filter(d => d.key !== key);
        due.push({ key, value, more, at: time + (more && !calm ? WAIT[key] : 0) });
      }
    },
    // call once the camera is where it will be drawn from
    face(camera) {
      marks.quaternion.copy(camera.quaternion);
      U.uNear.value = 0.35 + 0.65 * smooth(3.8, 8.2, camera.position.distanceTo(wisp.position));
    },
    // a still for ?shot=: run is [vx, vz, bend] of a wisp on the move
    still(pose, called) {
      name = called; awake = true; typing = false; written = SECOND.length;
      size = 1; hover = HOVER; open = 1; lit = 1; fade = pose.run ? 0.35 : 1;
      wisp.position.set(pose.x, Math.max(pose.y + HOVER, AFLOAT), pose.z);
      const [dx, dz, bend = 0] = pose.run ?? [0, 0];
      past.forEach((p, i) => { const t = i * 0.05; p.set(-dx * t + bend * t * t * dz, pose.run ? i * 0.006 : 0, -dz * t - bend * t * t * dx); });
      shape(dx, dz, 0);
      dress(1);
    },
    // the name: being typed, or already known
    ask() { name = ''; awake = false; typing = true; written = 0; writeClock = 0; },
    say(typed) { if (typed.length > name.length) pulse = 1; name = typed; },
    wake(called) { name = called; awake = true; typing = false; written = 0; writeClock = 0; squashV += 3; },
    known(called) { name = called; awake = true; typing = false; written = SECOND.length; size = 1; hover = HOVER; open = 1; lit = 1; },
    jump() { squashV += 4; },
    land(fall) { dipV += 6.3 * clamp(0.4 + fall * 0.25, 0.4, 1); },
    // where a mark is in the world, as it faced you in the last frame. part: 'rule', 'mind', 'tool' or 'bag'
    anchor(part, i = 0) {
      const spots = AT[part];
      return new THREE.Vector3(...spots[clamp(i, 0, spots.length - 1)]).multiply(marks.scale).applyQuaternion(marks.quaternion).add(wisp.position);
    },
    // three quick squashes, without a sound. Nothing moves with reduced motion
    laugh() { if (!calm) giggle = 0; },
    // the marks in full light, also just after moving
    bright(on) {
      full = Boolean(on);
      if (calm) fade = !awake ? 0 : full || still > 1 ? 1 : 0.35;
    },
  };
}
