// The worn body round you: parts drawn as lines (architecture.md, section 8; art-direction.md, 7). CAST's file.
//   createWorn(stage) → { ready, set(model), update(dt) }      model: as cast.wear() and game/hud/body.js take it
// You stay the light. A part is the robot's own (chr_you), drawn in three passes: its depth; the body blown up by 2.2 px
// with its front taken away, which leaves a line round it (in the maker's colour, half pale); a breath of dark glass with
// the light lines. It draws itself from the joint outwards. The head, the ring and the ball are never drawn: that is you,
// view/agent.js. The two talk through YOU there: what you wear changes the heart, and the body needs to know your feet.
import { extrasOf, instance, loadBox, skinned } from '../view/digital.js';
import { YOU } from '../view/agent.js';
import { heightAt, shown } from '../world/here.js';
import { ball, MAKERS, PARTS, worn as parse } from './model.js';

const DRAWS_IN = 1.4; // s: a part draws itself on you
const IN_UNIFORMS = ['', 'legs', 'arms', 'heart', 'voice', 'switch']; // uWorn[n]: the part's number in the file
// what a maker gave it, beside its colour: the number of the pattern in the shader
const PATTERNS = { legs: { socks: 1, strays: 2 }, arms: { wardens: 3, socks: 4 }, heart: { strays: 5, wardens: 6 } };

const VERTEX = `precision highp float; precision highp int;
attribute vec3 position, normal; attribute vec2 uv; attribute vec4 color;
#include<bonesDeclaration>
uniform mat4 world, viewProjection; uniform highp vec3 uEye;
uniform float uHull, uArm, uHead, uWorn[6]; uniform vec2 uView; uniform vec3 uVoiceAt, uSwitchAt;
varying vec3 vP, vN, vO; varying vec2 vK; varying float vGrow;
void main(){
  mat4 finalWorld=world;
  #include<bonesVertex>
  float part=floor(1.5-uv.y); int i=int(clamp(part,0.,5.));
  vec4 p=finalWorld*vec4(position,1.);
  vec3 add=vec3(0.); float g=0.; // g: how far from its joint, 0 to 1
  if(i==1) g=(.975-position.y)/.975;
  else if(i==2){ g=distance(position,vec3(sign(position.x)*.272,1.47,0.))/.9; add.x=sign(position.x)*uArm; }
  else if(i==3) g=distance(position,vec3(0.,1.3,0.))/.38;
  else if(i==4){ g=distance(position,vec3(0.,1.52,.14))/.07; add=uVoiceAt; }
  else if(i==5){ g=distance(position,vec3(0.,1.376,-.148))/.05; add=uSwitchAt; }
  p.xyz+=mat3(world)*add;
  vP=p.xyz; vN=normalize(mat3(finalWorld)*normal); vO=position; vK=vec2(uv.x,part); vGrow=clamp(g,0.,1.);
  gl_Position=viewProjection*p;
  if(part>5.5||uWorn[i]<=0.){ gl_Position=vec4(0.,0.,2.,1.); return; }
  // the voice and the switch stand on the ball, which is drawn nearer than it is (view/agent.js): so are they
  if(i>=4&&uHead<1.){ vec4 near=viewProjection*vec4(p.xyz+normalize(uEye-p.xyz)*2.75*(1.-uHead),1.); gl_Position.z=near.z/near.w*gl_Position.w; }
  if(uHull>0.){ vec2 d=(viewProjection*vec4(vN,0.)).xy*uView; gl_Position.xy+=normalize(d+1e-6)/uView*uHull*2.*gl_Position.w; }
}`;

const FRAGMENT = `
varying vec3 vP, vN, vO; varying vec2 vK; varying float vGrow;
uniform float uMode, uWorn[6], uPattern[6]; uniform vec3 uMaker[6];
void main(){
  int i=int(clamp(vK.y,0.,5.)+.5);
  float drawn=uWorn[i];
  if(vGrow>drawn*1.04) discard;
  if(uMode<.5){ gl_FragColor=vec4(0.); return; } // the depth alone
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  if(i==5){ gl_FragColor=vec4(haze(uMode<1.5?vec3(1.,.55,.45):vec3(.8,.035,.02),V,dist*.6),uMode<1.5?1.:.96); return; } // a red button, whoever made it
  vec3 maker=uMaker[i];
  float pen=drawn<.999?smoothstep(drawn-.12,drawn,vGrow):0.; // the point of the pen that draws it
  if(uMode<1.5){ gl_FragColor=vec4(haze(mix(vec3(.80,.97,.93),maker,.5)*1.5+pen,V,dist*.6),1.); return; } // the line
  float e=1.-abs(dot(normalize(vN),V)); int k=int(vK.x+.5), m=int(uPattern[i]+.5); float y=vO.y;
  vec3 c=mix(vec3(.004,.014,.05),maker*.35,e*e); float a=.46+.3*e*e; // dark glass
  if(m==1){ c=mix(vec3(1.,.46,.76),vec3(.87,.06,.35),step(.5,fract(y*8.5))); a=y<.62?.86:.5; } // striped socks to over the knee
  else if(m==2){ // two legs that never met: one long and violet, one a dancer's
    if(vO.x>0.){ float z=abs(fract(y*9.)-.5)*.1-.025; c=mix(vec3(.075,.02,.21),vec3(.62,1.,.1),1.-smoothstep(.006,.012,abs(vO.x-.112-z))); a=.92; }
    else{ c=vec3(.95,.55,.62); a=.62; } }
  else if(m==3){ c=mix(vec3(.86,.89,1.),vec3(.013,.159,1.),1.-smoothstep(.006,.010,abs(fract(y*9.)-.5)/9.)); a=.82; } // ruled in blue like a form
  else if(m==4){ c=vec3(.95,.30,.56); a=.8; }
  else if(m==5){ float z=abs(fract(y*7.)-.5)*.12-.03; c=mix(vec3(.075,.02,.21),vec3(.62,1.,.1),1.-smoothstep(.008,.016,abs(vO.x-z))); a=.9; } // violet, cracked in lime
  else if(m==6){ c=mix(vec3(.86,.89,1.),vec3(.013,.159,1.),(1.-smoothstep(.004,.009,abs(y-1.21)))*step(abs(vO.x),.1)); a=.8; } // white, with a drawer
  if(k==3){ c=maker*1.5; a=.95; } // the light lines
  c+=pen*1.5; a=max(a,pen);
  gl_FragColor=vec4(haze(c,V,dist*.6),a);
}`;

const UNIFORMS = ['uMode', 'uHull', 'uArm', 'uHead', 'uWorn', 'uMaker', 'uPattern', 'uView', 'uVoiceAt', 'uSwitchAt'];
const VOICE = [0, 1.52, .14], SWITCH = [0, 1.376, -.148]; // where the two sit on the robot
const NECK = 1.585;                                       // and how high the joint of its head is at rest
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

export function createWorn(stage) {
  const B = globalThis.BABYLON, { scene, engine } = stage;
  const now = Object.fromEntries(PARTS.map(id => [id, 0])), want = { ...now }, by = Object.fromEntries(PARTS.map(id => [id, 'own']));
  const drawn = new Array(6).fill(0), colours = new Array(18).fill(0), patterns = new Array(6).fill(0);
  const voiceAt = new B.Vector3(), switchAt = new B.Vector3(), view = new B.Vector2(), swing = new B.Quaternion();
  let body = null, mats = [], extras = {}, voice = null, voiceRest = null, neck = null, toNeck = [], phase = 0, shownBody = false, frames = 0, time = 0;

  const ready = loadBox(scene, 'chr_you').then(box => {
    body = instance(stage, box, 'worn');
    extras = extrasOf(box);
    const first = body.mesh, side = first.material?.sideOrientation;
    const pass = (name, mode, mesh, set) => {
      const mat = skinned(stage, name, VERTEX, FRAGMENT, { uniforms: UNIFORMS, blend: B.Constants.ALPHA_COMBINE, cull: true });
      if (side !== undefined) mat.sideOrientation = side;
      mat.setFloat('uMode', mode);
      mat.setFloat('uHull', 0);
      set?.(mat);
      // drawn after all else of the picture, in a group of its own that keeps the depth of the first
      Object.assign(mesh, { material: mat, renderingGroupId: 1, alphaIndex: 100 + mode, alwaysSelectAsActiveMesh: true, numBoneInfluencers: 1 });
      return mat;
    };
    const twin = name => {
      const mesh = first.clone(name, first.parent);
      mesh.skeleton = first.skeleton;
      mesh.isPickable = false;
      return mesh;
    };
    const line = twin('worn line'), fill = twin('worn glass');
    // a blending material is set not to write depth: for the first two passes that has to be taken back, and forced
    const writes = { disableDepthWrite: false, forceDepthWrite: true };
    mats = [
      pass('worn depth', 0, first, m => Object.assign(m, { ...writes, disableColorWrite: true })),
      pass('worn line', 1, line, m => Object.assign(m, { ...writes, cullBackFaces: false })),
      pass('worn glass', 2, fill),
    ];
    scene.setRenderingAutoClearDepthStencil(1, false);
    voice = body.node('voice');
    voiceRest = voice?.rotationQuaternion?.clone() ?? null;
    neck = body.node('head');
    toNeck = [];
    for (let node = neck; node; node = node.parent) toNeck.unshift(node);
    body.holder.setEnabled(false);
    shownBody = false;
  });

  function set(model) {
    const parts = parse(model);
    for (const id of PARTS) {
      want[id] = parts[id].drawn;
      if (parts[id].drawn > 0) by[id] = parts[id].by;
    }
    if (frames < 3) Object.assign(now, want); // what you came with is on you at once
  }

  function animate(dt) {
    const legs = now.legs > .5, air = legs && !YOU.ground;
    const gliding = YOU.hover && Boolean(body.groups.hover); // with a heart you can hold the air (move/verbs.js)
    const name = gliding ? 'hover' : !legs ? 'idle' : air || YOU.speed >= 3.2 ? 'run' : YOU.speed > .25 ? 'walk' : 'idle';
    const group = body.groups[name];
    if (!group) return;
    const own = name === 'walk' ? extras.walk_speed : name === 'run' ? extras.run_speed : null;
    phase = air && !gliding ? .18 : (phase + dt * (own ? YOU.speed / own : 1) / group.getLength()) % 1; // in the air: one long step
    if (!group.isStarted) {
      group.start(false);
      group.pause();
    }
    group.goToFrame(group.from + phase * (group.to - group.from));
    if (voice && voiceRest) { // the three arcs at your throat swing when you speak
      B.Quaternion.RotationYawPitchRollToRef(0, 0, YOU.talk > 0 ? Math.sin(time * 15) * .5 : 0, swing);
      voiceRest.multiplyToRef(swing, voice.rotationQuaternion);
    }
  }

  // a run leans you forward: where the clip has taken the neck from where it stands at rest, so that your head goes too
  function followNeck(dt) {
    if (!neck) return;
    for (const node of toNeck) node.computeWorldMatrix(true); // from the top down, or the numbers are last frame's
    const at = neck.getAbsolutePosition(), feet = body.holder.position, k = 1 - Math.exp(-25 * dt);
    const to = [at.x - feet.x, at.y - feet.y - NECK * body.holder.scaling.y, at.z - feet.z];
    for (let i = 0; i < 3; i++) YOU.neck[i] += (to[i] - YOU.neck[i]) * k;
  }

  function update(dt) {
    frames++;
    time += dt;
    for (const id of PARTS) now[id] = want[id] > now[id] ? Math.min(want[id], now[id] + dt / DRAWS_IN) : want[id];
    const { r, h } = ball(now);
    Object.assign(YOU, { r, h, iris: now.eye, legs: now.legs, head: now.heart, body: Math.max(now.legs, now.arms, now.heart) });
    // on legs you stand on the land as it is drawn, in steps, and not on the smooth sum of it
    const under = heightAt(YOU.x, YOU.z);
    YOU.lift = damp(YOU.lift, YOU.ground && Math.abs(YOU.foot - under) < .35 ? shown(YOU.x, YOU.z) - under : 0, 14, dt);
    const any = now.legs + now.arms + now.heart + now.voice + now.switch > 0;
    if (!body) return;
    if (any !== shownBody) body.holder.setEnabled(shownBody = any);
    if (!any) return void YOU.neck.fill(0);
    body.holder.position.set(YOU.x, YOU.y, YOU.z);
    body.holder.rotation.y = YOU.heading + Math.PI;
    body.holder.scaling.set(1, 1 - YOU.squash, 1);
    animate(dt);
    followNeck(dt);
    for (let i = 1; i < 6; i++) {
      const id = IN_UNIFORMS[i];
      drawn[i] = now[id];
      patterns[i] = PATTERNS[id]?.[by[id]] ?? 0;
      colours.splice(i * 3, 3, ...MAKERS[by[id]]);
    }
    // while there is no chest yet, the voice and the switch sit on the ball
    const bare = 1 - now.heart, high = YOU.high;
    voiceAt.set(0, (high - r * .55 - VOICE[1]) * bare, (r * .92 - VOICE[2]) * bare);
    switchAt.set(0, (high + r * .1 - SWITCH[1]) * bare, (-r - .01 - SWITCH[2]) * bare);
    view.set(engine.getRenderWidth(), engine.getRenderHeight());
    for (const [mode, mat] of mats.entries()) {
      mat.setFloats('uWorn', drawn);
      mat.setArray3('uMaker', colours);
      mat.setFloats('uPattern', patterns);
      mat.setFloat('uArm', .2 * bare); // arms hang farther out than on the robot, or the ball hides them
      mat.setFloat('uHead', now.heart);
      mat.setVector3('uVoiceAt', voiceAt);
      mat.setVector3('uSwitchAt', switchAt);
      mat.setVector2('uView', view);
      if (mode === 1) mat.setFloat('uHull', 2.2 * view.y / 1080);
    }
  }

  return { ready, set, update };
}
