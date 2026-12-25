// The fibres of the big island: one instanced draw for each near chunk of land, sown by the worker (isle/cut.js sow).
// LAND's file. The shaders are the first island's (view/grass.js), copied so that LAND may change them.
//   createGrass(stage, kit, { calm }) → { chunk(what, one), update(drawn) }   // chunk: the land's onChunk
import { material, v3 } from '../../view/shade.js';
import { CHUNK, heightAt } from '../land.js';

const SHARE = [1, .5, .35, 0]; // of the blades, by level (architecture.md, section 11)
const WAKE = 9, EVERY = .26;   // your wake: this many places where you were, one every so many seconds

const VERTEX = `precision highp float; precision highp sampler2DShadow;
attribute vec3 position; attribute vec4 i0;
uniform mat4 viewProjection, uSunM; uniform vec3 uEye, uMe, uSunAt; uniform float uTime; uniform sampler2DShadow uShadow; uniform sampler2D uKnown;
uniform vec4 uWake[${WAKE}];
varying vec3 vP; varying vec4 vS; varying float vSh, vW;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  float t=position.y, s=i0.w, a=s*41., H=(.45+.80*h1(s*7.+1.))*(.75+.5*h1(floor(i0.x/3.)+floor(i0.z/3.)*31.))*smoothstep(.3,.8,textureLod(uKnown,i0.xz/1408.+.5,0.).r); vec2 dir=vec2(cos(a),sin(a));
  vec3 root=i0.xyz; float wind=sin(root.x*.22+root.z*.13+uTime*1.3)*.5+sin(root.x*.61-root.z*.4+uTime*2.1)*.25, lean_=(.06+.16*h1(s*3.))*H;
  vec2 off=dir*lean_*t*t+vec2(.13,.05)*wind*t*t*H; vec2 o=root.xz-uMe.xz; float push=exp(-dot(o,o)/1.6)*step(abs(root.y+1.15-uMe.y),2.); off+=normalize(o+1e-3)*push*t*.9*H;
  vW=0.; // the wake: how near the fibre stands to the line you took in the last two seconds, and how long ago that was
  if(dot(o,o)<900.){ for(int i=0;i<${WAKE - 1};i++){ vec4 p0=uWake[i], p1=uWake[i+1]; vec2 ab=p1.xz-p0.xz, ap=root.xz-p0.xz; float h=clamp(dot(ap,ab)/max(dot(ab,ab),1e-4),0.,1.);
    vW=max(vW,(1.-smoothstep(.6,1.5,length(ap-ab*h)))*(1.-smoothstep(1.4,2.1,uTime-mix(p0.w,p1.w,h)))*step(abs(root.y-mix(p0.y,p1.y,h)),1.6)); } }
  vec3 p=root+vec3(off.x,H*t*(1.-.22*t*lean_/H-.35*push),off.y); float far=distance(uEye,p), half_=max(t<.92?mix(.021,.008,t/.9):mix(.024,.014,(t-.94)/.06),far*.00046); vec3 see=normalize(uEye-p);
  half_*=1.+.7*vW*step(.9,t);
  p+=normalize(cross(vec3(off.x,1.,off.y),see))*position.x*half_; vP=p; vS=vec4(t,s,position.x,0.);
  vec4 q=uSunM*vec4(root+vec3(0.,.5,0.)+uSunAt*.2,1.); vec3 c=q.xyz/q.w*.5+.5; vSh=c.x<.002||c.x>.998||c.y<.002||c.y>.998?1.:texture(uShadow,c);
  gl_Position=viewProjection*vec4(p,1.);
}`;

const FRAGMENT = `
varying vec3 vP; varying vec4 vS; varying float vSh, vW;
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; float t=clamp(vS.x,0.,1.), s=vS.y, r=fract(s*17.31);
  vec3 root=${v3('#1B7288')}*.42, tip=mix(${v3('#58D4DC')},${v3('#CFFFF8')},r*r), c=mix(root,mix(${v3('#2A88AC')}*.75,tip*.42,t),t);
  c*=.42+.72*vSh; c+=tip*uSunCol*.20*t*t*vSh*pow(max(dot(V,uSunAt)*.5+.5,0.),2.); // the Window's light comes through them
  float wave=pow(max(.5+.5*sin(vP.x*.09+vP.z*.13-uTime*.9+vn(vP.xz*.07)*5.),0.),6.); // light runs over the meadow
  float bead=smoothstep(.90,.94,t);
  c+=tip*bead*(.8+1.6*wave)*(.35+.65*r)*mix(1.,.5,smoothstep(20.,120.,dist));
  c+=poolsAt(vP.xz)*tip*1.6*t; c=mix(c,c*vec3(1.1,.9,.6)+GOLD*.25*t,pool(vP,8.));
  c+=GOLD*rings(vP.xz)*.3*t; c=mix(c,c*.7+uInk*.3*t,trailAt(vP.xz)*.8);
  c=mix(c,uInk*(2.3+.8*r),vW*bead*.95)+uInk*vW*t*t*.2; // what you have brushed
  c*=1.+.35*(1.-vS.z*vS.z);
  gl_FragColor=vec4(haze(c,V,dist),1.);
}`;

export function createGrass(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, glass = material(stage, 'grass', VERTEX, FRAGMENT, { attributes: ['position', 'i0'], uniforms: ['uWake'], samplers: ['uKnown'] });
  const ROW = [0, .5, .9, .94, 1], positions = [], indices = [];
  ROW.forEach((y, i) => {
    positions.push(-1, y, 0, 1, y, 0);
    if (i) { const o = i * 2; indices.push(o - 2, o - 1, o, o - 1, o + 1, o); }
  });
  const fur = new Set();
  const count = mesh => Math.round(mesh.metadata.blades * SHARE[stage.level]);
  const set = mesh => { mesh.forcedInstanceCount = count(mesh); mesh.setEnabled(mesh.forcedInstanceCount > 0); };
  stage.onLevel(() => fur.forEach(set));

  // x, y, z and when: the first is where you are now, the others where you were, each EVERY older than the one before
  const wake = new Float32Array(WAKE * 4);
  const forget = () => { for (let i = 0; i < WAKE; i++) wake.set([0, 0, 0, -99], i * 4); };
  forget();
  glass.setArray4('uWake', wake);
  let dropped = -99;

  return {
    chunk(what, one) {
      if (what === 'drop') { if (one.fur) { fur.delete(one.fur); one.fur.dispose(); } return; }
      if (!one.blades?.length) return;
      glass.setTexture('uKnown', one.known); // grass grows where you have been (isle/view/land.js)
      const mesh = new B.Mesh(`grass ${one.x},${one.z}`, stage.scene), data = new B.VertexData();
      Object.assign(data, { positions, indices });
      data.applyToMesh(mesh);
      mesh.setVerticesBuffer(new B.VertexBuffer(stage.engine, one.blades, 'i0', false, false, 4, true));
      mesh.isPickable = false;
      mesh.material = glass;
      mesh.doNotSyncBoundingInfo = true;
      mesh.metadata = { blades: one.blades.length / 4 };
      const x = one.x * CHUNK, z = one.z * CHUNK, y = heightAt(x + CHUNK / 2, z + CHUNK / 2);
      mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(x, y - 40, z), new B.Vector3(x + CHUNK, y + 40, z + CHUNK)));
      set(mesh);
      fur.add(mesh);
      one.fur = mesh;
    },
    update({ x, y, z, time }) {
      if (calm) return;
      if (time - dropped >= EVERY) { wake.copyWithin(4, 0, (WAKE - 1) * 4); dropped = time; }
      if (Math.hypot(x - wake[4], z - wake[6]) > 8) forget(); // you did not fly there: a jump by port
      wake.set([x, y, z, time]);
      glass.setArray4('uWake', wake);
    },
  };
}
