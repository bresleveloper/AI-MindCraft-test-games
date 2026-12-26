// How a .glb becomes a body, and the shader of the bodies (architecture.md, sections 4 and 8). CAST's file.
//   loadBox(scene, name) → Promise<AssetContainer>    assets/<name>.glb, fetched once. extrasOf(box): its own notes
//   instance(stage, box, name) → { holder, mesh, groups, node(name), dispose() }    one body from a box
//   skinned(stage, name, vertex, fragment, opts)      a material for bodies with bones; one serves any number of bodies
//   guestSkinned(stage, name, fragment, opts)         the same for npc_guests, which has no bones (uv2: what moves, where)
//   bodyMaterial(stage) · guestMaterial(stage)        the two of the digital island; the world outside makes its own
//   state(mesh)                                       what a body hides and how it is lit: read at every draw
//   createShades(stage) → { take() → { put(x, y, z, r, a), free() }, flush() }    the soft shade under bodies, one draw
// The assets (docs\expansion\art\pipeline.md): a colour per vertex; uv.x the kind (0 frame, 1 plate, 2 gloss, 3 light
// line, 4 own light, 5 paper); 1 - uv.y the number of the part. Their `hide` lists the parts that are not drawn at first.
import { material } from './shade.js';

const LOADER = {
  src: 'https://cdn.jsdelivr.net/npm/babylonjs-loaders@9.40.0/babylonjs.loaders.min.js',
  integrity: 'sha384-T0KuV2cX8nv2YnKrw4/KLkCeZs1b02dqxpGdF5TbjfonFGbNFnZvPdYdp/cI4MTV',
};

let arriving = null;
// the reader of .glb files (222 KB): asked for by the first body, on the worlds that have bodies
export function loader() {
  if (globalThis.BABYLON.GLTFFileLoader) return Promise.resolve();
  arriving ??= new Promise((came, failed) => {
    const tag = document.querySelector(`script[src="${LOADER.src}"]`)
      ?? document.head.appendChild(Object.assign(document.createElement('script'), { crossOrigin: 'anonymous', ...LOADER }));
    tag.addEventListener('load', () => came());
    tag.addEventListener('error', () => {
      arriving = null;
      tag.remove();
      failed(new Error('the reader of .glb files did not arrive'));
    });
  });
  return arriving;
}

const boxes = new Map();
export function loadBox(scene, name) {
  let box = boxes.get(name);
  if (!box) {
    box = loader().then(() => globalThis.BABYLON.LoadAssetContainerAsync(new URL(`../assets/${name}.glb`, import.meta.url).href, scene))
      .then(one => { one.animationGroups.forEach(g => g.stop()); return one; });
    boxes.set(name, box);
    box.catch(() => boxes.delete(name)); // another body may ask again
  }
  return box;
}
export const extrasOf = box => [...box.transformNodes, ...box.meshes].map(n => n.metadata?.gltf?.extras).find(Boolean) ?? {};

const fresh = () => ({ hide: new Float32Array(8).fill(-1), rim: [.62, .80, 1, .40], self: .10, flash: [0, 0, 0, 0], limb: [0, 0, 0] });
export function state(mesh) {
  if (!mesh.metadata?.body) mesh.metadata = { ...mesh.metadata, body: fresh() };
  return mesh.metadata.body;
}
export function hide(mesh, parts) {
  const slots = state(mesh).hide;
  slots.fill(-1);
  let i = 0;
  for (const part of parts) if (i < slots.length) slots[i++] = part;
}

export function instance(stage, box, name) {
  const B = globalThis.BABYLON;
  const made = box.instantiateModelsToScene(n => n, false, { doNotInstantiate: true }); // names stay: clips and bones
  const holder = new B.TransformNode(name, stage.scene);
  for (const root of made.rootNodes) root.parent = holder;
  made.animationGroups.forEach(g => g.stop());
  const meshes = holder.getChildMeshes(false).filter(m => m.getTotalVertices() > 0);
  const nodes = new Map(holder.getDescendants(false).map(n => [n.name, n]));
  for (const mesh of meshes) {
    mesh.metadata = { ...mesh.metadata, body: fresh() }; // its own, not the box's
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = false;
    if (mesh.skeleton) mesh.numBoneInfluencers = 1; // every vertex of ours follows one bone
    // the box of the bind pose would cut off what moves
    mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-1.6, -.3, -1.6), new B.Vector3(1.6, 3.4, 1.6)));
  }
  return {
    holder,
    mesh: meshes[0],
    groups: Object.fromEntries(made.animationGroups.map(g => [g.name, g])),
    node: name => nodes.get(name) ?? null,
    dispose() {
      made.animationGroups.forEach(g => g.dispose());
      made.skeletons.forEach(s => s.dispose());
      holder.dispose(); // the meshes too; the materials are shared and stay
    },
  };
}

// ---- the shaders ----
// what both vertex shaders do with the parts: a hidden one is put outside the picture, whole triangles of it
const PARTS_GLSL = `uniform vec4 uHideA, uHideB;
bool hidden(float part){ return any(lessThan(abs(uHideA-part),vec4(.5)))||any(lessThan(abs(uHideB-part),vec4(.5))); }`;

export const BODY_VERTEX = `precision highp float; precision highp int;
attribute vec3 position, normal; attribute vec2 uv; attribute vec4 color;
#include<bonesDeclaration>
uniform mat4 world, viewProjection; varying vec3 vP, vN, vC; varying vec2 vK;
${PARTS_GLSL}
void main(){
  mat4 finalWorld=world;
  #include<bonesVertex>
  vec4 p=finalWorld*vec4(position,1.); vP=p.xyz; vN=mat3(finalWorld)*normal; vC=color.rgb;
  float part=floor(1.5-uv.y); vK=vec2(uv.x,part);
  gl_Position=hidden(part)?vec4(0.,0.,2.,1.):viewProjection*p;
}`;

// npc_guests: all six stand on one spot and uLimb.z picks one (part = 100 * guest + code). uv2.x: what moves (1 head,
// 2 3 legs, 4 5 arms), 1 - uv2.y: the height it hinges at. A nod or a step is a turn about x there
export const GUEST_VERTEX = `precision highp float; precision highp int;
attribute vec3 position, normal; attribute vec2 uv, uv2; attribute vec4 color;
uniform mat4 world, viewProjection; uniform vec3 uLimb; varying vec3 vP, vN, vC; varying vec2 vK;
${PARTS_GLSL}
void main(){
  float part=floor(1.5-uv.y), guest=floor((part+.5)/100.), code=part-100.*guest;
  int limb=int(uv2.x+.5); float hinge=1.-uv2.y;
  float a=limb==1?uLimb.x:limb==2?uLimb.y:limb==3?-uLimb.y:limb==4?-uLimb.y*.8:limb==5?uLimb.y*.8:0.;
  float s=sin(a), c=cos(a);
  vec3 q=position, n=normal; q.y-=hinge; q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c); q.y+=hinge; n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);
  vec4 p=world*vec4(q,1.); vP=p.xyz; vN=mat3(world)*n; vC=color.rgb; vK=vec2(uv.x,code);
  gl_Position=abs(guest-uLimb.z)>.5||hidden(code)?vec4(0.,0.,2.,1.):viewProjection*p;
}`;

// the game's own light on a body (LIB of view/shade.js), as the art direction measured it: a light edge and a little
// light of its own for each faction, so that white stays white at night and violet reads against the teal
const FRAGMENT = `
varying vec3 vP, vN, vC; varying vec2 vK; uniform vec4 uRim, uFlash; uniform float uSelf;
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n;
  int k=int(vK.x+.5); vec3 body=vC, c; float facing=sat(dot(n,-V)), far=smoothstep(8.,40.,dist);
  if(k==3) c=body*(1.05+.55*far); // lines gain light with distance, as they lose width
  else if(k==4) c=body*(1.9+.6*far);
  else {
    float gloss=k==2?1.:k==1?.40:.10, sh=shadowAt(vP,n);
    vec3 fill=normalize(-V+vec3(0.,.65,0.)); // a soft light over your shoulder: shapes read from behind the camera
    c=body*(uSunCol*max(dot(n,uSunAt),0.)*sh*.62+amb(n)*.85+vec3(.62,.70,.86)*max(dot(n,fill),0.)*.62+poolsAt(vP.xz)*1.2);
    float F=.035+.9*pow(1.-facing,5.); vec3 R=reflect(V,n); c=mix(c,skyAt(vec3(R.x,abs(R.y)*.9+.02,R.z)),F*gloss*.8);
    vec3 H=normalize(uSunAt-V); c+=uSunCol*pow(max(dot(n,H),0.),k==2?200.:46.)*.22*gloss*sh;
    c+=uRim.rgb*pow(1.-facing,2.6)*uRim.w*(k==0?.35:1.)*(.65+.35*n.y);
    c+=body*GOLD*pool(vP,7.)*1.6+body*uSelf*(.75+.25*n.y)*(1.+2.2*smoothstep(18.,55.,dist));
  }
  c=mix(c,uFlash.rgb*1.3,uFlash.w*(.3+.7*pow(1.-facing,1.4))); // it has seen you: amber, then red; on white too
  gl_FragColor=vec4(haze(c,V,dist*.6),1.);
}`;

const OWN = ['uHideA', 'uHideB', 'uRim', 'uSelf', 'uFlash'];
// every body that wears the material hands it its own numbers, just before it is drawn
function hook(mat) {
  const B = globalThis.BABYLON;
  mat.onBindObservable.add(mesh => {
    const effect = mat.getEffect();
    if (!effect) return;
    if (mesh.skeleton) B.BindBonesParameters(mesh, effect); // the engine does it only for the first body of a run
    const s = mesh.metadata?.body;
    if (!s) return;
    effect.setFloat4('uHideA', s.hide[0], s.hide[1], s.hide[2], s.hide[3]);
    effect.setFloat4('uHideB', s.hide[4], s.hide[5], s.hide[6], s.hide[7]);
    effect.setFloat4('uRim', ...s.rim);
    effect.setFloat('uSelf', s.self);
    effect.setFloat4('uFlash', ...s.flash);
    effect.setFloat3('uLimb', ...s.limb);
  });
  return mat;
}
export const skinned = (stage, name, vertex, fragment, { uniforms = [], ...more } = {}) =>
  hook(material(stage, name, vertex, fragment, { attributes: ['position', 'normal', 'uv', 'color'], uniforms: [...OWN, ...uniforms], ...more }));
export const guestSkinned = (stage, name, fragment, { uniforms = [], ...more } = {}) =>
  hook(material(stage, name, GUEST_VERTEX, fragment, { attributes: ['position', 'normal', 'uv', 'uv2', 'color'], uniforms: [...OWN, 'uLimb', ...uniforms], ...more }));

const made = new WeakMap(); // stage → { body, guest }
const shared = stage => made.get(stage) ?? made.set(stage, {}).get(stage);
export const bodyMaterial = stage => shared(stage).body ??= skinned(stage, 'bodies', BODY_VERTEX, FRAGMENT);
export const guestMaterial = stage => shared(stage).guest ??= guestSkinned(stage, 'guests standing', FRAGMENT);

// ---- the soft shade under bodies: they throw none into the shadow map ----
const SHADE_VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute float aDim; uniform mat4 viewProjection; varying vec2 vO; varying vec3 vP; varying float vA;
void main(){ vO=uv; vP=position; vA=aDim; gl_Position=viewProjection*vec4(position,1.); }`;
const SHADE_FRAGMENT = `varying vec2 vO; varying vec3 vP; varying float vA;
void main(){ vec3 V=vP-uEye; float dist=length(V); V/=dist; float a=vA*(1.-smoothstep(.25,1.,length(vO))); if(a<.004) discard; gl_FragColor=vec4(haze(vec3(.004,.012,.03),V,dist*.6),a); }`;

export function createShades(stage, most = 48) {
  const B = globalThis.BABYLON;
  const mesh = new B.Mesh('body shades', stage.scene);
  const at = new Float32Array(most * 12), dim = new Float32Array(most * 4), corner = new Float32Array(most * 8), indices = [];
  for (let i = 0; i < most; i++) {
    corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8);
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const data = new B.VertexData();
  Object.assign(data, { positions: at, uvs: corner, indices });
  data.applyToMesh(mesh, true);
  mesh.setVerticesData('aDim', dim, true, 1);
  const mat = material(stage, 'body shade', SHADE_VERTEX, SHADE_FRAGMENT, { attributes: ['position', 'uv', 'aDim'], blend: B.Constants.ALPHA_COMBINE });
  Object.assign(mesh, { material: mat, alphaIndex: 2, isPickable: false, alwaysSelectAsActiveMesh: true }); // right after the sea
  const free = Array.from({ length: most }, (_, i) => most - 1 - i);
  let dirty = false;
  const write = (i, x, y, z, r, a) => {
    at.set([x - r, y, z - r, x + r, y, z - r, x + r, y, z + r, x - r, y, z + r], i * 12);
    dim.fill(a, i * 4, i * 4 + 4);
    dirty = true;
  };
  return {
    take() {
      const i = free.pop();
      if (i === undefined) return { put() {}, free() {} };
      return {
        put: (x, y, z, r, a = .5) => write(i, x, y, z, r, a),
        free() {
          write(i, 0, 0, 0, 0, 0);
          free.push(i);
        },
      };
    },
    flush() {
      if (!dirty) return;
      dirty = false;
      mesh.updateVerticesData('position', at);
      mesh.updateVerticesData('aDim', dim);
    },
  };
}
