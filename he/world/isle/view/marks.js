// The landmarks: one tall thing at every place, always there, so that a place is seen from far (art direction, 4). DRESS's
// file. Ten here; the Sill's is the Window (window.js), and the giant over the bench is giant.js.
//   createMarks(stage, kit) → { door }   // door.force: the height of the gap under the Door when somebody opens it (m),
//   door.rate: how fast it goes there (m/s)
// Each is one draw of the kit's glass, with its own moves (a ringing receiver, a head that turns, slats that go up),
// a third of the haze, dashed edges where you have not been (land.knownAt), and a flash as the first ring passes.
// What glows or fades (the Door's daylight and what passes under it, the arcs of a ring, the camera's cone, the old
// window's copies, the bench lamp's light) is one more mesh. The bench and the sock are ART's .glb.
import { lin, material } from '../../view/shade.js';
import { thingShader } from '../../view/kit.js';
import { BODY_VERTEX, createShades, instance, loadBox, skinned } from '../../view/digital.js';
import { PLACES } from '../map.js';
import { heightAt } from '../land.js';
import { BENCH, benchHides } from '../places/bench.js';

export const door = { force: null, lift: 20, rate: 45 }; // rate: m/s
const FOOT = 60.3, Z = -560, SLAT = 20, WIDE = 170, HIGH = 140; // the Door (its foot is LAND's level top)
// the order of uSeen[]: who knows where you have been. The bench, the Door (and the giant) are never dashed
const KNOWN = ['switchboard', 'checkpoint', 'feed', 'underside', 'lag', 'links', 'cache', 'forum', 'bench', 'door'];
const WHITE = ['#C6D2F2', '#6FA0FF'], WHITER = ['#DDE6FB', '#FFFFFF'], VIOLET = ['#2B1454', '#B8F53C'], PINK = ['#E8519F', '#FFD3EA'], CREAM = ['#FFF1FA', '#FF9BD6'];

// ---- the moves, shared by the glass and the glow ----
const MOVES = `
vec3 rotY(vec3 p,float a){ float ca=cos(a), sa=sin(a); return vec3(ca*p.x+sa*p.z, p.y, ca*p.z-sa*p.x); }
float quart(float t){ float s=t/3.6; return (floor(s)+smoothstep(.8,1.,fract(s)))*1.5707963; }
float h1(float n){ return fract(sin(n*91.7)*4375.85); }
vec2 spot(float k){ return vec2(h1(k)*40.-20., h1(k+17.3)*12.-6.); }
vec3 drag(float t){ float s=t/3.2, k=floor(s); return vec3(mix(spot(k),spot(k+1.),smoothstep(0.,.55,fract(s))),0.); }
`;

const MARK_VERTEX = `precision highp float; precision highp int;
attribute vec3 position, normal; attribute vec4 c, e, q, anim, piv;
uniform mat4 world, viewProjection; uniform float uTime, uLift;
varying vec3 vP, vN; varying vec4 vC, vE, vQ, vK;
${MOVES}
void main(){
  vec3 p=position, n=normal; int k=int(anim.x+.5); float ph=anim.y;
  if(k==1){ float t=mod(uTime-ph,6.), on=step(t,1.7)*step(fract(t*2.2),.72), a=sin(uTime*38.)*.07*on, ca=cos(a), sa=sin(a); vec3 o=p-piv.xyz; p=piv.xyz+vec3(o.x*ca-o.y*sa, o.x*sa+o.y*ca+abs(sin(uTime*19.))*.9*on, o.z); n=vec3(n.x*ca-n.y*sa, n.x*sa+n.y*ca, n.z); }
  else if(k==2){ float a=quart(uTime); p=piv.xyz+rotY(p-piv.xyz,a); n=rotY(n,a); }
  else if(k==3){ p.y+=sin(uTime*.42+ph)*1.6; p.x+=step(.9,fract(uTime*.09+ph*.31))*sin(uTime*47.)*.25; }
  else if(k==5){ p+=drag(uTime); }
  else if(k==7){ p.y=min(p.y+uLift, piv.y); }
  vec4 w=world*vec4(p,1.); vP=w.xyz; vN=mat3(world)*n; vC=c; vE=e; vQ=q; vK=vec4(anim.w, piv.w, anim.x, anim.y);
  gl_Position=viewProjection*w;
}`;

// the haze of a landmark (.42 of the distance, violet .10), the dark before the first ping at its true place, and the
// flash as that ring passes it (uRingF: where it began, how long ago, how strong)
const LANDMARK_END = (glow, extra) => `
  float kk=1.-exp(-pow(max(dist*${extra},0.)/620.,1.4));
  c=mix(c,skyAt(normalize(vec3(V.x,max(V.y,0.)+.015,V.z))),kk)*(1.-.45*uHush);
  if(uDark>0.) c*=1.-uDark*smoothstep(uPing.z-8.,uPing.z+8.,distance(vP.xz,uPing.xy));
  if(uRingF.w>0.){ float age=uRingF.z-log(distance(vP.xz,uRingF.xy)/8.7+1.); if(age>0.) c+=(${glow})*exp(-age*2.4)*uRingF.w; }
  gl_FragColor=vec4(c,1.);`;

function markShader() {
  const end = 'gl_FragColor=vec4(haze(c,V,dist),1.);';
  const source = thingShader(`
    float seen=uSeen[int(vK.x+.5)]; int kind=int(vK.z+.5);
    if(seen<.999){ float P=2.*exp2(floor(log2(max(dist,60.)/60.))); float dash=step(.38,fract((vP.x+vP.y*1.17+vP.z*.83)/P));
      line*=mix(dash,1.,seen); into*=mix(.25,1.,seen); own*=mix(.8,1.,seen); body*=mix(.86,1.,seen); }
    if(kind==4){ float head=min(mod(uTime*8.,15.),10.), lit=exp(-mod(head-vK.w+11.,11.)*.42); own=body*(.05+1.3*lit); line*=.35+lit; body*=.3+.7*lit; }
    if(kind==6){ float t=fract(uTime*.7-vK.w*.18); own=body*(t<.3?1.8:.2); }
    if(kind==8){ if(fract((vP.x*.7+vP.y+vP.z*.5)/2.2)<.55) discard; body*=.3; own*=.3; line*=.7; }
    if(kind==9){ own=body*step(.5,fract(uTime*.8+vK.w))*2.2; }
  `, 'varying vec4 vK; uniform float uSeen[11]; uniform vec4 uRingF;');
  if (!source.includes(end)) console.warn('isle marks: the kit shader has changed, the landmarks keep its haze');
  return source.replace(end, LANDMARK_END('(vE.rgb*vE.a*(line+into*.3)*1.6+body*.8)', 'vK.y'));
}

// what glows and what passes: premultiplied, so that a 0 in alpha only adds. g.x: what it is
const GLOW_VERTEX = `precision highp float; precision highp int;
attribute vec3 position; attribute vec2 uv; attribute vec4 g, h;
uniform mat4 viewProjection, view; uniform float uTime, uLift; uniform vec4 uLamp; uniform highp vec3 uMe;
varying vec3 vP; varying vec2 vU; varying vec4 vG;
${MOVES}
void main(){
  vec3 p=position; int k=int(g.x+.5);
  if(k==1&&h.x>.5) p.y=${FOOT}+uLift*.8;
  else if(k==3){ vec3 right=vec3(view[0][0],view[1][0],view[2][0]), up=vec3(view[0][1],view[1][1],view[2][1]); p=position+right*h.x+up*h.y; }
  else if(k==4||k==5){ p=h.xyz+rotY(position-h.xyz,quart(uTime)); }
  else if(k==7){ p+=drag(uTime-g.y); }
  else if(k==9){ p=h.z>.5?vec3(uMe.x+h.x, uMe.y-1.1, uMe.z+h.y):uLamp.xyz; }
  else if(k==10){ p=vec3(uMe.x+h.x, uMe.y-1.07, uMe.z+h.y); }
  vP=p; vU=uv; vG=g; gl_Position=viewProjection*vec4(p,1.);
}`;

const GLOW_FRAGMENT = `
varying vec3 vP; varying vec2 vU; varying vec4 vG; uniform sampler2D uThings; uniform float uLift; uniform vec4 uThing, uRingF, uLamp;
const vec3 WARM=vec3(1.,.84,.58);
float slab(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; int k=int(vG.x+.5); vec4 o=vec4(0.); float open=uLift, day=uDay, far=.42;
  if(k==0){ // the air round the gap
    vec2 off=vP.xy-vec2(0.,${FOOT}+open*.5), far2=max(abs(off)-vec2(80.,open*.5),0.); float d=length(far2*vec2(1.,.9));
    o.rgb=WARM*((.20+.30*day)*exp(-d/(18.+14.*day))+(.07+.03*day)*exp(-d/(70.+12.*day))*smoothstep(330.,190.,abs(vP.x))*smoothstep(380.,230.,vP.y))*smoothstep(-30.,30.,vP.y-${FOOT});
  } else if(k==1){ // a sheet of light down the longest stairs. Its width is worked out here: two triangles would bend it into
    // two wedges. And none of it close to you, where it would be a blurred orange shape across the picture
    float half_=vU.y<.6?mix(150.,112.,vU.y/.6):mix(112.,85.,(vU.y-.6)/.4), u=sat(vP.x/(2.*half_)+.5);
    float edge=smoothstep(0.,.18,u)*smoothstep(1.,.82,u), ray=.55+.45*vn(vec2(u*22.+uTime*.04,1.));
    o.rgb=WARM*edge*ray*pow(vU.y,1.7)*(.22+.2*day)*smoothstep(25.,90.,dist);
  } else if(k==2){ // a fan of light over the Door
    float x=vU.x*2.-1., ray=.45+.55*vn(vec2(vU.x*17.+uTime*.03,3.)); o.rgb=WARM*exp(-x*x*3.2)*ray*exp(-vU.y*(5.4-2.4*day))*(.16+.2*day);
  } else if(k==3){ // the arcs of a phone that rings
    float t=mod(uTime-vG.y,6.), on=step(t,1.7), r=length(vU), side=smoothstep(.55,.8,abs(vU.x)/max(r,.001)), a=0.;
    for(int i=0;i<3;i++){ float rad=.3+fract(t*1.1+float(i)/3.)*.68; a+=(1.-smoothstep(.018,.045,abs(r-rad)))*(1.-rad); }
    o.rgb=(vG.z<1.5?vec3(.45,.75,1.):vG.z<2.5?vec3(.7,1.,.3):vec3(1.,.5,.8))*a*side*on*2.6;
  } else if(k==4){ // where the camera of the tower looks
    float edge=smoothstep(.78,1.,abs(vU.y)), scan=.6+.4*step(.5,fract(vU.x*9.-uTime*1.3));
    o.rgb=vec3(.12,.35,1.)*((1.-vU.x*.7)*(.18*scan+.55*edge))*smoothstep(1.,.93,vU.x); o.a=.18*(1.-vU.x);
  } else if(k==5){ o.rgb=vec3(.14,.36,1.)*.12*(1.-vU.x); }
  else if(k==7){ // the old window, as it was a moment ago, and a moment before that
    vec2 m=vU*vec2(18.,12.); float d=slab(m,vec2(18.,12.),3.), w=fwidth(d), line=1.-smoothstep(.35,.35+w*1.5,abs(d+.45));
    float bar=1.-smoothstep(.2,.2+w*1.5,abs(m.y-7.4)), fill=step(d,0.), age=vG.y/3.;
    vec3 col=mix(vec3(.10,.90,.50),vec3(.50,.32,.55),clamp(age,0.,1.)); float a=(1.-clamp(age,0.,1.))*.62;
    o=vec4(col*(max(line,bar*fill*.8)*a+fill*.028*a), fill*.11*a);
  } else if(k==9){ o.rgb=vec3(.95,.97,1.)*.11*uLamp.w*(1.-vU.y*.55)*(.75+.25*vn(vec2(vU.x*40.,uTime*.3))); far=0.; }
  else if(k==10){ float r=length(vU); o.rgb=vec3(1.,.95,.85)*.20*uLamp.w*exp(-r*r*3.)*(1.-smoothstep(.85,1.,r)); far=0.; }
  else if(k==12){ // daylight under the slats, and somebody's feet going past
    float y=(vP.y-${FOOT})/20.; vec3 c=y<1.?mix(vec3(1.02,.66,.30),vec3(1.,.92,.74),smoothstep(0.,.6,y)):mix(vec3(1.,.92,.74),vec3(.55,.76,1.),smoothstep(1.,4.5,y));
    c=mix(c,vec3(.62,.78,1.),smoothstep(.6,1.6,y)*.55);
    if(uThing.w>0.){ vec2 u=vec2((vP.x-uThing.x)/uThing.z+.5,(vP.y-${FOOT})/uThing.w); if(u.x>0.&&u.x<1.&&u.y<1.){ float a=texture(uThings,vec2((u.x+uThing.y)/4.,u.y)).a; c=mix(c,vec3(.020,.016,.042),a*.97); } }
    o=vec4(c*mix(.55,1.7,smoothstep(.05,.55,dot(c,vec3(.33)))),1.);
  }
  float kk=1.-exp(-pow(max(dist*far,0.)/620.,1.4)); o.rgb=mix(o.rgb,skyAt(normalize(vec3(V.x,max(V.y,0.)+.015,V.z)))*o.a,kk);
  if(uDark>0.) o*=1.-uDark*smoothstep(uPing.z-8.,uPing.z+8.,distance(vP.xz,uPing.xy));
  if(uRingF.w>0.&&k<3){ float age=uRingF.z-log(distance(vP.xz,uRingF.xy)/8.7+1.); if(age>0.) o.rgb*=1.+2.*exp(-age*2.); }
  gl_FragColor=o;
}`;

// ART's two: the kind of a face is in uv.x (3 and 4 give light), the colour of a vertex is its own
const BODY_FRAGMENT = `
varying vec3 vP, vN, vC; varying vec2 vK; uniform vec4 uHole, uRingF; uniform float uSee;
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n;
  // the low shelf of the bench is left out in the middle, and it and the drawers along the way from west to east: the
  // ways go through there (isle/places/bench.js leaves the same corridor free)
  // when the bench would hide you, its top and all on it turn to glass (dithered); close to the lens it goes altogether
  bool mine=abs(vP.x-uHole.x)<19.&&abs(vP.z-uHole.z)<8.;
  if(mine&&uSee>0.&&(vP.y>uHole.y+3.4||dist<4.)&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<uSee*.86) discard;
  if(vP.y>uHole.y+.7&&vP.y<uHole.y+3.95&&(abs(vP.x-uHole.x)<uHole.w&&abs(vP.z-uHole.z)<4.4||abs(vP.x-uHole.x)<16.&&abs(vP.z-uHole.z)<1.9)) discard;
  int k=int(vK.x+.5); vec3 body=vC, c; float facing=sat(dot(n,-V));
  if(k==3) c=body*1.7; else if(k==4) c=body*2.6; else {
    float gloss=k==2?1.:k==1?.4:.1, sh=shadowAt(vP,n); vec3 fill=normalize(-V+vec3(0.,.65,0.));
    c=body*(uSunCol*max(dot(n,uSunAt),0.)*sh*.8+amb(n)*1.1+vec3(.62,.70,.86)*max(dot(n,fill),0.)*.5+poolsAt(vP.xz)*1.2);
    float F=.035+.9*pow(1.-facing,5.); vec3 R=reflect(V,n); c=mix(c,skyAt(vec3(R.x,abs(R.y)*.9+.02,R.z)),F*gloss*.8);
    c+=vec3(.55,.70,1.)*pow(1.-facing,2.6)*.32*(.65+.35*n.y)+body*(.16+.3*uDay*max(n.y,0.));
    c+=body*GOLD*pool(vP,7.)*1.6;
  }
  ${LANDMARK_END('body*.9+vec3(.3,.4,.6)*pow(1.-facing,2.)', '.42')}
}`;

// ---- the gap's four: boots, a wheel, paws, a dog's nose, flat and dark ----
function silhouettes(scene) {
  const B = globalThis.BABYLON, t = new B.DynamicTexture('isle door things', { width: 1024, height: 256 }, scene, true);
  const g = t.getContext(); g.clearRect(0, 0, 1024, 256); g.fillStyle = g.strokeStyle = '#000';
  const oval = (x, y, rx, ry = rx, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
  for (const [x, lift] of [[18, 0], [134, -10]]) { // two boots under rolled trousers
    g.beginPath(); g.moveTo(x + 10, 0); g.lineTo(x + 66, 0); g.lineTo(x + 66, 92 + lift); g.lineTo(x + 6, 92 + lift); g.fill();
    g.fillRect(x + 2, 86 + lift, 68, 22);
    g.beginPath(); g.moveTo(x + 10, 104 + lift); g.lineTo(x + 62, 104 + lift); g.lineTo(x + 66, 170 + lift); g.quadraticCurveTo(x + 108, 178 + lift, x + 110, 226 + lift); g.lineTo(x + 110, 240 + lift); g.lineTo(x, 240 + lift); g.lineTo(x, 222 + lift); g.closePath(); g.fill();
    g.fillRect(x - 4, 236 + lift, 120, 20 - lift);
  }
  { const x = 384, y = 138; g.lineWidth = 20; g.beginPath(); g.arc(x, y, 108, 0, 7); g.stroke(); g.lineWidth = 5; // a bicycle's wheel
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 104, y + Math.sin(a) * 104); g.stroke(); }
    oval(x, y, 15); g.lineWidth = 12; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40, 0); g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 70, 8); g.stroke(); }
  for (const [x, w, up] of [[534, 30, 0], [588, 26, 18], [668, 28, 0], [716, 24, 12]]) { // four paws of a dog
    g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x - 6, 150, x + 4, 214 - up); g.lineTo(x + w, 214 - up); g.quadraticCurveTo(x + w + 8, 150, x + w + 2, 40); g.fill();
    oval(x + w / 2 + 6, 232 - up, w * .85, 22);
  }
  oval(624, 44, 116, 54);
  { const x = 896; oval(x, 36, 110, 92); oval(x, 118, 82, 70); oval(x, 174, 56, 44); g.globalCompositeOperation = 'destination-out'; // a dog's nose
    oval(x - 22, 180, 13, 8, -.6); oval(x + 22, 180, 13, 8, .6); g.fillRect(x - 3, 190, 6, 26); g.globalCompositeOperation = 'source-over'; }
  t.update(true);
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return t;
}
const SIZES = [[19, 19], [19, 19], [24, 18], [27, 19]]; // how wide and high each of them stands in the gap (m)

// ---------------------------------------------------------------------------------------------------------------------
export async function createMarks(stage, kit) {
  const B = globalThis.BABYLON, scene = stage.scene;
  const uRingF = new B.Vector4(0, 0, 0, 0), uThing = new B.Vector4(0, 0, 0, 0), uLamp = new B.Vector4(0, 0, 0, 0), seen = new Float32Array(11).fill(1);
  const glass = material(stage, 'isle marks', MARK_VERTEX, markShader(), { attributes: ['position', 'normal', 'c', 'e', 'q', 'anim', 'piv'], uniforms: ['uSeen', 'uRingF', 'uLift'] });
  const glow = material(stage, 'isle marks glow', GLOW_VERTEX, GLOW_FRAGMENT, { attributes: ['position', 'uv', 'g', 'h'], uniforms: ['uLift', 'uThing', 'uRingF', 'uLamp', 'view'], samplers: ['uThings'], blend: B.Constants.ALPHA_PREMULTIPLIED });
  glow.setTexture('uThings', silhouettes(scene));

  // ---- a landmark of the kit: what moves is told by the run of its vertices ----
  function mark(id, hz, make) {
    const b = kit.build(), runs = [], idx = KNOWN.indexOf(id);
    const part = (kind, phase, pivot, draw, haze = hz) => { const from = b.count(); draw(); runs.push([from, b.count(), kind, phase, pivot, haze]); };
    make(b, part);
    const mesh = b.done(`mark ${id}`, { cast: false });
    const n = mesh.getTotalVertices(), anim = new Float32Array(n * 4), piv = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { anim.set([0, 0, 0, idx], i * 4); piv.set([0, 0, 0, hz], i * 4); }
    for (const [from, to, kind, phase, at, haze] of runs) for (let i = from; i < to; i++) { anim.set([kind, phase, 0, idx], i * 4); piv.set([at[0], at[1], at[2], haze], i * 4); }
    mesh.setVerticesData('anim', anim, false, 4);
    mesh.setVerticesData('piv', piv, false, 4);
    mesh.material = glass;
    const box = mesh.getBoundingInfo().boundingBox; // what moves goes past the box of where it was made
    mesh.setBoundingInfo(new B.BoundingInfo(box.minimum.subtract(new B.Vector3(30, 10, 30)), box.maximum.add(new B.Vector3(30, 40, 30))));
    return mesh;
  }

  // ---- the glow's builder ----
  const gp = [], gu = [], gg = [], gh = [], gi = [];
  function face(points, uvs, what, more = [0, 0, 0, 0]) {
    const o = gp.length / 3;
    points.forEach((p, i) => { gp.push(...p); gu.push(...uvs[i]); gg.push(what[0] ?? 0, what[1] ?? 0, what[2] ?? 0, what[3] ?? 0); gh.push(...(Array.isArray(more[0]) ? more[i] : more)); });
    for (let i = 1; i < points.length - 1; i++) gi.push(o, o + i, o + i + 1);
  }
  const QUAD = [[0, 0], [1, 0], [1, 1], [0, 1]], SIGNED = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const ring = (x, y, z, r, phase, colour) => face([[x, y, z], [x, y, z], [x, y, z], [x, y, z]], SIGNED, [3, phase, colour], SIGNED.map(([u, v]) => [u * r, v * r, 0, 0]));

  // ---- the lights that are only points: sparks under the slabs and the one that tries to cross at Dead Links ----
  const points = [];
  const spark = () => points.push([0, -99, 0, 0, 1, 1, 1, 1]) - 1;
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  // ---------------------------------------------------------------- THE SWITCHBOARD: three phones that ring in turn
  mark('switchboard', .42, (b, part) => {
    const y = heightAt(0, 250);
    const cord = (a, z, sag, turns) => Array.from({ length: 46 }, (_, i) => { const t = i / 45, s = Math.sin(t * Math.PI), w = t * turns * Math.PI * 2;
      return [a[0] + (z[0] - a[0]) * t - s * sag + Math.cos(w) * .75, a[1] + (z[1] - a[1]) * t + Math.sin(w) * .75, a[2] + (z[2] - a[2]) * t + s * 1.5]; });
    { const x = -70, z = 236; // white, straight and tall
      b.paint(...WHITE, { power: 1.3, glow: .2 }).box(x, y + 5.4, z, 22, 10, 18, { bevel: .8, taper: 2.2, foot: .7 });
      b.paint('#8FA3E0', '#6FA0FF', { power: 1, glow: .2 }).box(x, y + .5, z, 23.4, 1, 19.4, { bevel: .2 });
      b.paint('#1B2A66', '#8FC0FF', { power: 1.6, glow: .45 });
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const h = y + 2.5 + r * 1.95; b.box(x + (c - 1) * 3.4, h, z + 9 - 2.2 * (h - y - .4) / 10 + .15, 2.4, 1.35, .5, { bevel: 0 }); }
      b.paint(...WHITE, { power: 1.2, glow: .2 }).box(x - 8.5, y + 11.2, z, 3, 2, 7.5, { bevel: .4 }).box(x + 8.5, y + 11.2, z, 3, 2, 7.5, { bevel: .4 });
      part(1, 0, [x, y + 14, z], () => {
        b.paint(...WHITER, { power: 1.2, glow: .24 }).box(x, y + 14.6, z, 24, 3.6, 5.4, { bevel: 1.2 });
        for (const s of [-1, 1]) b.box(x + s * 11.2, y + 13.2, z, 5.6, 5.6, 8, { bevel: 1.5 });
      });
      b.paint('#AFC0F0', '#FFFFFF', { glow: .2 }).tube(cord([x - 13.4, y + 12, z], [x - 11.2, y + 2.4, z + 3], 2.4, 9), .28, 5);
      ring(x, y + 16.5, z + 4, 19, 0, 1);
    }
    { const x = 70, z = 236; // pink and round
      b.paint(...PINK, { power: 1.1, glow: .2 }).round(x, z, 12, y, y + 9, 30, { bevel: 2.4, foot: .7 });
      b.paint(...CREAM, { power: 1.2, glow: .34 }).round(x, z, 7.4, y + 9, y + 11.4, 24, { bevel: 1 });
      for (let k = 0; k < 10; k++) { const a = -.35 + k / 10 * Math.PI * 1.85; b.paint('#FFF1FA', '#FF9BD6', { glow: .55 }).box(x + Math.cos(a) * 3.9, y + 4.7 + Math.sin(a) * 3.3, z + 12.05, 1.5, 1.5, .6, { bevel: .35 }); }
      b.paint('#FFB4E1', '#FFFFFF', { glow: .4 }).box(x, y + 4.7, z + 11.95, 2.6, 2.6, .8, { bevel: .7 });
      part(1, 2, [x, y + 15, z], () => {
        b.paint('#F060AE', '#FFFFFF', { power: 1, glow: .2 }).tube([[x - 12, y + 14.2, z], [x - 7, y + 17, z], [x + 7, y + 17, z], [x + 12, y + 14.2, z]], [3.2, 2.3, 2.3, 3.2], 14);
        for (const s of [-1, 1]) b.box(x + s * 12.2, y + 13.4, z, 6, 5, 7.6, { bevel: 2.3 });
      });
      b.paint('#FFB4E1', '#FFFFFF', { glow: .2 }).tube(cord([x + 14.6, y + 12, z], [x + 10, y + 2.4, z + 4], -2.6, 9), .28, 5);
      ring(x, y + 17.5, z + 4, 19, 2, 3);
    }
    { const x = -12, z = 204; // violet, knocked onto its back in the grass, its cable bitten through
      b.paint(...VIOLET, { power: 1.45, glow: .24 }).push([x, y + 6.4, z - 3], [.82, -.3, .05]); // tipped up out of the grass: its keys look at you
      b.box(0, 0, 0, 20, 9, 17, { bevel: 1.2, foot: .8, taper: 2 });
      b.paint('#3A1E6E', '#B8F53C', { power: 1.5, glow: .34 }).box(0, 4.7, 1.2, 14.6, .6, 11, { bevel: .15 });
      b.paint('#B8F53C', '#F2FFC9', { glow: .6 });
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) b.box((c - 1) * 3.6, 5.1, -2.6 + r * 2.55, 2.4, .5, 1.55, { bevel: 0 });
      b.paint(...VIOLET, { power: 1.45, glow: .24 }).box(-7, 5.4, -6, 3.2, 2.4, 3.6, { bevel: .5 }).box(7, 5.4, -6, 3.2, 2.4, 3.6, { bevel: .5 }); // the empty cradle
      b.pop();
      part(1, 4, [x, y + 3, z + 15], () => { // the receiver lies beside the way to the bench, not across it
        b.paint(...VIOLET, { power: 1.45, glow: .3 }).push([x, y + 2.7, z + 15], [0, .95, .08]);
        b.box(0, .3, 0, 19, 3.2, 4.6, { bevel: 1.2 });
        for (const s of [-1, 1]) b.box(s * 8.6, -.1, 0, 5.8, 4.8, 6.6, { bevel: 1.5 });
        b.pop();
      });
      const bite = [x - 11, y + .8, z + 13];
      b.paint('#4B2A8C', '#B8F53C', { glow: .25 }).tube([[x - 9, y + 3, z - 1], [x - 14, y + .7, z + 3], [x - 13.5, y + .6, z + 9], bite], .5, 6)
        .tube([[x - 7, y + 2.2, z + 23], [x - 10.5, y + .6, z + 21], [x - 10, y + .6, z + 17], [x - 9, y + .7, z + 15]], .5, 6);
      b.paint('#B8F53C', '#F2FFC9', { glow: 1.2 });
      for (const [end, dx, dy, dz] of [[bite, -1.4, 1.6, 1], [bite, .2, .9, 1.6], [[x - 9, y + .7, z + 15], -1.2, 1.3, -.8], [[x - 9, y + .7, z + 15], -1.6, .2, .2]]) b.tube([end, [end[0] + dx, end[1] + dy, end[2] + dz]], .18, 4);
      ring(x, y + 7, z + 15, 13, 4, 2);
    }
  });

  // ---------------------------------------------------------------- THE CHECKPOINT: a tower with the head of a camera
  mark('checkpoint', .42, (b, part) => {
    const x = -368, z = 4, y = heightAt(x, z), head = y + 60;
    b.paint(...WHITE, { power: 1.3, glow: .16 });
    for (let i = 0; i < 4; i++) b.box(x, y + 6.7 + i * 13, z, 17 - i * 2.2, 13.4, 17 - i * 2.2, { bevel: .7, foot: .74 });
    b.paint('#1E6FFF', '#9CC6FF', { glow: .7, power: 1.4 }).box(x, y + 13.4, z, 16.2, .7, 16.2, { bevel: 0 }).box(x, y + 39.4, z, 11.8, .7, 11.8, { bevel: 0 });
    b.paint('#27305C', '#1E6FFF', { power: 1.6 }).box(x, y + 52.6, z, 12.5, 1.8, 12.5, { bevel: .4 });
    part(2, 0, [x, head, z], () => {
      b.paint(...WHITER, { power: 1.2, glow: .2 }).box(x, head, z, 22, 13.6, 22, { bevel: 1.6, foot: .8 });
      b.paint(...WHITE, { power: 1.1, glow: .2 }).box(x, head + 7.9, z + 3, 23.4, 2.2, 27, { bevel: .6 });
      b.paint('#0B1C52', '#3F86FF', { power: 1.6, glow: .35 }).tube([[x, head, z + 10.6], [x, head, z + 15.6]], 5.9, 22);
      b.push([x, head, z + 15.3], [Math.PI / 2, 0, 0]);
      b.paint('#0B1A4A', '#9CC6FF', { power: 2.4, glow: .7 }).round(0, 0, 5.3, -.3, .3, 26, { bevel: .2 });
      b.paint('#1E6FFF', '#FFFFFF', { glow: 1.2 }).round(0, 0, 2.5, .1, .55, 20, { bevel: .15 });
      b.paint('#FFFFFF', '#FFFFFF', { glow: 1.6 }).round(-1.7, -1.7, .8, .45, .75, 10, { bevel: .1 });
      b.pop();
    });
    b.paint('#8FA3E0', '#6FA0FF', { glow: .2 }).tube([[x, head + 9, z], [x, head + 15, z]], .35, 6);
    part(9, 0, [x, head, z], () => b.paint('#5FA0FF', '#FFFFFF', { glow: 1 }).box(x, head + 15.6, z, 1.5, 1.5, 1.5, { bevel: .5 }));
    // a row of gates, and you walk through them: the way to the Cache goes through the one in the middle
    for (let k = -2; k <= 4; k++) {
      const gx = -350 + k * 13, gz = 106, gy = heightAt(gx, gz);
      b.paint(...WHITE, { power: 1.1, glow: .14 });
      for (const s of [-1, 1]) b.box(gx + s * 4.4, gy + 6.5, gz, 1.8, 13, 2.4, { bevel: .3, foot: .7 });
      b.box(gx, gy + 13.6, gz, 11.4, 2.4, 2.8, { bevel: .3 });
      part(9, k * .17, [0, 0, 0], () => b.paint('#5FA0FF', '#FFFFFF', { glow: .9 }).box(gx, gy + 13.6, gz + 1.5, 2.4, .9, .3, { bevel: 0 }));
    }
    // where it looks: a cone on the ground and the beam from the lens, turning with the head
    const g = y + .5, to = 84, half = 17 * Math.PI / 180, arc = Array.from({ length: 9 }, (_, i) => { const a = -half + i / 8 * 2 * half; return [x + Math.sin(a) * to, g, z + Math.cos(a) * to]; });
    for (let i = 0; i < 8; i++) face([[x, g, z + 9], arc[i], arc[i + 1]], [[0, (i / 4) - 1], [1, (i / 4) - 1], [1, ((i + 1) / 4) - 1]], [4], [x, g, z, 0]);
    face([[x, head, z + 15.6], arc[0], arc[8]], [[0, 0], [1, 0], [1, 1]], [5], [x, head, z, 0]);
  });

  // ---------------------------------------------------------------- THE FEED: kiosks like cupcakes (the sock is a .glb)
  mark('feed', .42, (b) => {
    for (const [x, z, s] of [[318, -44, .8], [318, 96, .72], [404, -50, .62], [384, 120, .82]]) {
      const y = heightAt(x, z);
      b.paint(...PINK, { power: 1, glow: .16 }).round(x, z, 6 * s, y, y + 7.6 * s, 18, { bevel: .5, foot: .7 });
      b.paint('#FFF1FA', '#FF9BD6', { glow: .3 }).round(x, z, 7.8 * s, y + 7.6 * s, y + 9.8 * s, 18, { bevel: .9 });
      b.paint('#FFB4E1', '#FFFFFF', { glow: .24 }).round(x, z, 5.6 * s, y + 9.8 * s, y + 11.8 * s, 16, { bevel: .9 });
      b.paint('#FFF1FA', '#FFFFFF', { glow: .34 }).round(x, z, 3.2 * s, y + 11.8 * s, y + 13.4 * s, 12, { bevel: .8 });
      b.paint('#FF3B6A', '#FFD0D8', { glow: .7 }).round(x, z, 1.4 * s, y + 13.4 * s, y + 15 * s, 10, { bevel: .5 });
      b.paint('#2A1540', '#FF9BD6', { glow: .25, power: 1.7 }).box(x, y + 4 * s, z + 6 * s, 5 * s, 3.2 * s, .5, { bevel: 0 });
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.paint(i % 2 ? '#5CF2A5' : '#7FD8FF', '#FFFFFF', { glow: .8 }).box(x + Math.cos(a) * 6.4 * s, y + 10 * s, z + Math.sin(a) * 6.4 * s, .55, .55, .55, { bevel: 0 }); }
    }
    for (const [x, z, col] of [[316, -36, '#B89CFF'], [308, 90, '#5CF2A5'], [400, -62, '#FF7FB5'], [392, 112, '#7FD8FF']]) {
      const y = heightAt(x, z);
      b.paint('#FFF1FA', '#FFFFFF', { glow: .25 }).tube([[x, y, z], [x, y + 14, z]], .2, 5);
      b.paint(col, '#FFFFFF', { glow: .6 }).quad([x, y + 14, z], [x + 5.4, y + 12.4, z], [x + 5.4, y + 12.4, z], [x, y + 10.8, z], { n: [0, 0, 1] });
    }
  });

  // ---------------------------------------------------------------- THE UNDERSIDE: a slab that broke, hanging crooked
  const slabs = [[-112, 34, .42, .25, 96], [106, 29, -.55, -.35, 78], [-178, 24, -.7, .1, 52], [170, 42, .85, .4, 44]];
  mark('underside', .1, (b, part) => {
    const y0 = heightAt(0, -300);
    slabs.forEach(([x, h, tilt, turn, w], n) => part(3, n * 1.9, [x, y0 + h, -300], () => {
      b.push([x, y0 + h, -300], [.12, turn, tilt]);
      b.paint(...VIOLET, { power: 1.3, glow: .18 });
      b.box(-w * .26, 0, 0, w * .46, 7, 44, { bevel: .7, foot: .8 }); // two pieces, and a crack between them
      b.paint('#341760', '#B8F53C', { power: 1.1, glow: .16 }).box(w * .25, -1.6, 3, w * .48, 6, 38, { bevel: .7, foot: .8 });
      b.paint(...VIOLET, { power: 1.2, glow: .2 });
      for (let i = 0; i < 6; i++) { const u = rnd() - .5, v = rnd() - .5; b.box(u * w * .9, -5.5 - rnd() * 3, v * 36, 5 + rnd() * 9, 4 + rnd() * 5, 5 + rnd() * 9, { bevel: .5, taper: 1.8 }); } // wedges under it
      for (const s of [-1, 1]) b.box(s * w * .5, -.5 + s, s * 9, 6, 4, 14, { bevel: .5, taper: 1.4 });
      b.paint('#5A3A9C', '#B8F53C', { power: 1.4, glow: .14 });
      for (let i = 0; i < 3; i++) b.box((rnd() - .5) * w * .7, 6.4, (rnd() - .5) * 28, 5.5, 5.5, 5.5, { bevel: .4 }); // crates that stayed on it
      for (let i = 0; i < 5; i++) { // cables that hang from it, with a lime end
        const u = (rnd() - .5) * w * .85, v = (rnd() - .5) * 30, long = 8 + rnd() * 14;
        b.paint('#4B2A8C', '#B8F53C', { glow: .2 }).tube([[u, -3, v], [u + rnd() * 3 - 1.5, -3 - long * .6, v], [u + rnd() * 5 - 2.5, -3 - long, v + rnd() * 3]], .35, 5);
        b.paint('#B8F53C', '#F2FFC9', { glow: 1.3 }).box(u + rnd() * 2 - 1, -3.6 - long, v, .9, 1.2, .9, { bevel: .3 });
      }
      b.pop();
    }));
  });
  const under = Array.from({ length: 8 }, spark);

  // ---------------------------------------------------------------- THE LAG: a loading ring, stuck at eleven of twelve
  mark('lag', .42, (b, part) => {
    const x = -350, z = -340, cy = 58, R = 21.5;
    const seg = (k, dx, dy, dz) => { const a = k / 12 * Math.PI * 2; return [[x + Math.sin(a) * R + dx, cy + Math.cos(a) * R + dy, z + dz], [0, 0, -a]]; };
    for (let k = 0; k < 11; k++) part(4, k, [x, cy, z], () => {
      b.paint('#BFE9FF', '#FFFFFF', { glow: .5, power: 1.2 }).push(...seg(k, 0, 0, 0)).box(0, 0, 0, 5.4, 9, 5, { bevel: 1.1, foot: .8 }).pop();
    });
    for (let k = 0; k < 11; k++) part(8, 0, [0, 0, 0], () => { // everything twice, a step apart
      b.paint('#6FB6D8', '#CFF2FF', { glow: .15 }).push(...seg(k, 4.2, -3.2, -7)).box(0, 0, 0, 5.4, 9, 5, { bevel: 1.1 }).pop();
    });
    b.paint('#8FF5E1', '#FFFFFF', { glow: .55 }).push(...seg(11, 0, 0, 0)); // the twelfth is only dashes: not yet
    const dashed = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay); for (let t = 0; t < l; t += 2.3) { const u = t / l, v = Math.min(l, t + 1.4) / l; for (const s of [-2.5, 2.5]) b.tube([[ax + (bx - ax) * u, ay + (by - ay) * u, s], [ax + (bx - ax) * v, ay + (by - ay) * v, s]], .24, 4); } };
    dashed(-2.7, -4.5, -2.7, 4.5); dashed(2.7, -4.5, 2.7, 4.5); dashed(-2.7, 4.5, 2.7, 4.5); dashed(-2.7, -4.5, 2.7, -4.5);
    b.pop();
    // a dent under it: a ring on the ground, open where the slow pools are (a whole disc lay over them like a lid; M4)
    b.paint('#3A8FA0', '#8FF5E1', { glow: .2, power: 1.2 });
    for (let k = 0; k < 40; k++) {
      const a = k / 40 * Math.PI * 2, px = x + Math.sin(a) * 16, pz = z + Math.cos(a) * 16, h = heightAt(px, pz);
      if (h > 2) b.push([px, h, pz], [0, a, 0]).box(0, .12, 0, 1.9, .24, .6, { bevel: .08 }).pop();
    }
  });

  // ---------------------------------------------------------------- DEAD LINKS: two halves of a bridge that never meet
  const bridge = { x: 350, z: -340, y: heightAt(350, -340) };
  mark('links', .42, (b) => {
    const { x, z, y } = bridge;
    b.paint('#8FA6DA', '#E6EFFF', { power: 1.2, glow: .14 });
    for (const s of [-1, 1]) {
      b.box(x + s * 48, y + 40, z, 6.4, 92, 6.4, { bevel: .8, foot: .6 });
      b.box(x + s * 48, y + 87.4, z, 9.4, 3, 9.4, { bevel: .6 }).box(x + s * 48, y + 62, z, 8, 2, 8, { bevel: .4 }).box(x + s * 48, y + 22, z, 8.4, 2, 8.4, { bevel: .4 });
      b.push([x + s * 27, y + 46 - (s > 0 ? 4 : 0), z], [0, 0, s * .09]);
      b.paint('#A9BCEB', '#E6EFFF', { power: 1.3, glow: .2 }).box(0, 0, 0, 40, 2.6, 12, { bevel: .4 });
      b.paint('#8FA6DA', '#E6EFFF', { power: 1, glow: .2 });
      for (let i = 0; i < 5; i++) for (const t of [-5.6, 5.6]) b.box(-18 + i * 9, 2.3, t, .4, 2.2, .4, { bevel: 0 });
      for (const t of [-5.6, 5.6]) b.tube([[-20, 3.4, t], [20, 3.4, t]], .2, 4);
      b.box(-s * 21.6, -1.4, -3, 3.4, 1.4, 3.6, { bevel: .3 }).box(-s * 23.4, -3.6, 2.6, 2.2, 1, 2.8, { bevel: .2 }); // pieces that came off
      b.pop();
      b.paint('#A9C8FF', '#FFFFFF', { glow: .25 });
      for (let k = 0; k < 4; k++) for (const t of [-5.6, 5.6]) b.tube([[x + s * 48, y + 85, z + t * .4], [x + s * (13 + k * 9.4), y + 47 - (s > 0 ? 3 : 0), z + t]], .28, 4);
      const end = x + s * 7, low = y + 42.6 - (s > 0 ? 4 : 0);
      b.paint('#6F86C0', '#CFE0FF', { glow: .2 });
      for (const [t, l] of [[-4, 9], [1, 13], [5, 7]]) b.tube([[end, low, z + t], [end - s * 1.4, low - l * .6, z + t + .6], [end - s * .4, low - l, z + t + 1.4]], .24, 4);
    }
  });
  const crossing = spark(), trail = Array.from({ length: 6 }, spark);

  // ---------------------------------------------------------------- THE CACHE: an old window that somebody drags
  const old = { x: -340, z: 352, y: heightAt(-340, 352) + 30 };
  mark('cache', .42, (b, part) => {
    const { x, z, y } = old, W = 36, H = 24, r = 3;
    const corner = (cx, cy, a0) => Array.from({ length: 5 }, (_, i) => { const a = a0 + i / 4 * Math.PI / 2; return [x + cx + Math.cos(a) * r, y + cy + Math.sin(a) * r, z]; });
    const outline = [...corner(W / 2 - r, H / 2 - r, 0), ...corner(-W / 2 + r, H / 2 - r, Math.PI / 2), ...corner(-W / 2 + r, -H / 2 + r, Math.PI), ...corner(W / 2 - r, -H / 2 + r, Math.PI * 1.5)];
    part(5, 0, [x, y, z], () => {
      b.paint('#0F3A36', '#5CF2A5', { power: 1.4, glow: .2 }).box(x, y - 2.2, z - .5, W - 1.4, H - 5.4, .5, { bevel: 0 });
      b.paint('#2FA873', '#C9FFE4', { power: 1.2, glow: .35 }).box(x, y + H / 2 - 2.4, z - .3, W - 1.4, 4.2, .7, { bevel: .2 });
      b.paint('#5CF2A5', '#E6FFF2', { glow: .5 }).tube([...outline, outline[0]], .6, 8);
      ['#FF6B6B', '#FFD24D', '#F0FFF0'].forEach((col, i) => b.paint(col, '#FFFFFF', { glow: .9 }).box(x - W / 2 + 3.6 + i * 2.6, y + H / 2 - 2.4, z + .2, 1.6, 1.6, .6, { bevel: .6 }));
      b.paint('#3FCF92', '#C9FFE4', { glow: .45 });
      for (let i = 0; i < 4; i++) b.box(x - 6.6 + (i % 2) * 1.5, y + 3.4 - i * 3.3, z, 17 - (i % 3) * 3, 1.1, .3, { bevel: 0 });
      b.paint('#14524A', '#5CF2A5', { power: 1.6, glow: .25 }).box(x + 10.4, y - 2, z, 10, 11, .4, { bevel: .3 });
      b.paint('#FFD24D', '#FFF1C0', { glow: .7 }).box(x + 12.4, y + .6, z + .3, 2.4, 2.4, .3, { bevel: 1 });
      b.push([x + 1, y + H / 2 - 1.6, z + 1.4], [Math.PI / 2, 0, 0]); // the pointer that holds it
      b.paint('#FFFFFF', '#7FD8FF', { power: 1.6, glow: .55 }).sheet([[0, 0], [0, 11], [2.7, 8.5], [4.7, 12.6], [6.8, 11.6], [4.9, 7.8], [8.4, 7.8]], -.7, .7, { bevel: .25, bottom: true });
      b.pop();
    });
  });
  { const { x, y, z } = old;
    for (let i = 20; i >= 1; i--) face([[x - 18, y - 12, z - .8 - i * .12], [x + 18, y - 12, z - .8 - i * .12], [x + 18, y + 12, z - .8 - i * .12], [x - 18, y + 12, z - .8 - i * .12]], SIGNED, [7, i * .15]);
  }

  // ---------------------------------------------------------------- THE OLD FORUM: a pillar of stone speech bubbles
  mark('forum', .42, (b, part) => {
    // it floats over your head: standing on the ground, its lowest bubble swallowed the camera (J4, fault 3)
    const x = 334, z = 390, y = heightAt(x, z) + 12;
    // a speech bubble that stands: round corners and a tail; drawn flat and stood up, so u is down
    const outline = (w, h, tail) => {
      const r = Math.min(3.6, h / 3), pts = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 3; i++) { const a = a0 + i / 3 * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
      arc(w / 2 - r, h / 2 - r, 0); arc(-w / 2 + r, h / 2 - r, Math.PI / 2); arc(-w / 2 + r, -h / 2 + r, Math.PI);
      const t = tail * w * .26; pts.push([t - 2.4, -h / 2], [t + tail * 3.4, -h / 2 - 3.6], [t + 2.4, -h / 2]);
      arc(w / 2 - r, -h / 2 + r, Math.PI * 1.5);
      return pts.map(([u, v]) => [u, -v]);
    };
    const bubbles = [[0, 8.4, 24, 13, -1], [-3.4, 23, 19, 11, 1], [2.6, 36.4, 25, 12, -1], [-1.6, 49.4, 17, 10, 1], [.4, 62, 22, 12, -1]];
    bubbles.forEach(([dx, cy, w, h, tail], n) => {
      b.paint(n % 2 ? '#857A9E' : '#9B8DAC', '#FFC08A', { power: .9, glow: .14 }).push([x + dx, y + cy, z], [Math.PI / 2, 0, 0]);
      b.sheet(outline(w, h, tail), -3.2, 3.2, { bevel: .7, foot: .85, bottom: true });
      b.pop();
      if (n < 4) { b.paint('#4A3F63', '#FFB070', { glow: .2 }); for (let i = 0; i < 3; i++) b.box(x + dx - w * .14 + (i % 2) * 1.6, y + cy + 2.4 - i * 2.5, z + 3.35, w * (.5 - (i % 3) * .08), .75, .3, { bevel: 0 }); }
    });
    const [dx, cy] = bubbles[4];
    for (let i = 0; i < 3; i++) part(6, i, [0, 0, 0], () => {
      b.paint('#FFF1D6', '#FFFFFF', { glow: 1 }).push([x + dx - 4.6 + i * 4.6, y + cy + .4, z + 3.6], [Math.PI / 2, 0, 0]).round(0, 0, 1.55, -.4, .4, 14, { bevel: .25 }).pop();
    });
    // and the answers that were never given: empty, and only dashes
    b.paint('#FFB070', '#FFE3C4', { glow: .5 });
    for (const [bx, by, w, h, tail, bz] of [[-21, 19, 12, 7, 1, 2], [19, 41, 14, 8, -1, -4], [-17, 53, 9, 6, 1, 5]]) {
      const pts = outline(w, h, tail).map(([u, v]) => [x + bx + u, y + by - v, z + bz]);
      pts.push(pts[0]);
      for (let i = 1, run = 0; i < pts.length; i++) {
        const [a, c] = [pts[i - 1], pts[i]], l = Math.hypot(c[0] - a[0], c[1] - a[1]), at = t => [a[0] + (c[0] - a[0]) * t / l, a[1] + (c[1] - a[1]) * t / l, a[2]];
        for (let t = 2 - (run % 2); t < l; t += 2) b.tube([at(Math.max(0, t - 1.1)), at(t)], .22, 4);
        run += l;
      }
    }
  });

  // ---------------------------------------------------------------- THE DOOR: seven slats of 20 m, a drum, two rails
  mark('door', .42, (b, part) => {
    b.paint('#1D2A52', '#9FC0FF', { power: 1.1, glow: .25 });
    for (const s of [-1, 1]) b.box(s * (WIDE / 2 + 8), FOOT + HIGH / 2 + 4, Z, 16, HIGH + 18, 18, { bevel: 1.4, foot: .8 });
    b.box(0, FOOT + HIGH + 13, Z, WIDE + 44, 20, 26, { bevel: 2.4, foot: .8 });
    b.paint('#27376A', '#9FC0FF', { power: 1.3, glow: .3 });
    for (const s of [-1, 1]) b.box(s * (WIDE / 2 + 8), FOOT + HIGH + 13, Z + 13.6, 13, 13, 1.6, { bevel: 2 }); // the drum's two ends
    b.paint('#7FA0E8', '#FFFFFF', { glow: .45 });
    for (const s of [-1, 1]) b.box(s * (WIDE / 2 - .5), FOOT + HIGH / 2, Z + 4, .9, HIGH, .9, { bevel: 0 }); // where the slats run
    for (let i = 0; i < 7; i++) part(7, 0, [0, FOOT + HIGH + 1.2, 0], () => {
      b.paint(i % 2 ? '#27376A' : '#223060', '#8FB0F0', { power: .75, glow: .22 }).box(0, FOOT + (i + .5) * SLAT, Z + 1, WIDE - .4, SLAT - .7, 4, { bevel: 1.1, foot: .72 });
      b.paint('#31437C', '#7E9FE0', { power: .55, glow: .2 }).box(0, FOOT + (i + .5) * SLAT, Z + 3.1, WIDE - 8, 1, .5, { bevel: .2 });
    });
    part(7, 0, [0, FOOT + HIGH + 1.2, 0], () => {
      b.paint('#C8D6FF', '#FFFFFF', { glow: .35 });
      for (const s of [-1, 1]) { b.box(s * 24, FOOT + 6.4, Z + 5.4, 17, 2.2, 2.2, { bevel: .7 }); for (const t of [-1, 1]) b.box(s * 24 + t * 6.6, FOOT + 6.4, Z + 3.8, 1.6, 1.6, 2, { bevel: .2 }); }
      b.paint('#FFE3B0', '#FFFFFF', { glow: 1.2 }).box(0, FOOT + .45, Z + 3.3, WIDE - 1.4, .7, .5, { bevel: 0 }); // the lip catches the light
    });
  });
  // its light: the daylight itself first, then what hangs in the air before it
  face([[-WIDE / 2, FOOT, Z - 3], [WIDE / 2, FOOT, Z - 3], [WIDE / 2, FOOT + HIGH, Z - 3], [-WIDE / 2, FOOT + HIGH, Z - 3]], QUAD, [12]);
  face([[-330, FOOT - 40, Z + 9], [330, FOOT - 40, Z + 9], [330, 390, Z + 9], [-330, 390, Z + 9]], QUAD, [0]);
  face([[-150, 7, -388], [150, 7, -388], [112, FOOT + 1, -506], [-112, FOOT + 1, -506]], [[0, 0], [1, 0], [1, .6], [0, .6]], [1]);
  face([[-112, FOOT + 1, -506], [112, FOOT + 1, -506], [85, FOOT + 16, -556], [-85, FOOT + 16, -556]], [[0, .6], [1, .6], [1, 1], [0, 1]], [1], [[0, 0, 0, 0], [0, 0, 0, 0], [1, 0, 0, 0], [1, 0, 0, 0]]);
  face([[-120, FOOT, Z + 15], [120, FOOT, Z + 15], [176, 390, Z + 15], [-176, 390, Z + 15]], QUAD, [2]);

  // ---------------------------------------------------------------- THE BENCH: its lamp's light (the bench is a .glb)
  face([[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[0, 0], [0, 1], [1, 1]], [9], [[0, 0, 0, 0], [-3.4, 0, 1, 0], [3.4, 0, 1, 0]]);
  face([[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[0, 0], [0, 1], [1, 1]], [9], [[0, 0, 0, 0], [0, -3.4, 1, 0], [0, 3.4, 1, 0]]);
  face([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], SIGNED, [10], SIGNED.map(([u, v]) => [u * 4.6, v * 4.6, 0, 0]));

  // ---- one mesh for all that glows ----
  const air = new B.Mesh('isle marks glow', scene), data = new B.VertexData();
  Object.assign(data, { positions: gp, uvs: gu, indices: gi });
  data.applyToMesh(air);
  air.setVerticesData('g', new Float32Array(gg), false, 4);
  air.setVerticesData('h', new Float32Array(gh), false, 4);
  Object.assign(air, { material: glow, isPickable: false, alwaysSelectAsActiveMesh: true, alphaIndex: 1 });
  const lamps = kit.lights('isle mark sparks', points);
  lamps.mesh.alwaysSelectAsActiveMesh = true;

  // ---------------------------------------------------------------- ART's bench and sock
  let lamp = null, rest = null, head = null, turned = 0, bodySkin = null, see = 0;
  try {
    const skin = skinned(stage, 'isle marks glb', BODY_VERTEX, BODY_FRAGMENT, { uniforms: ['uHole', 'uRingF', 'uSee'] });
    skin.setVector4('uHole', new B.Vector4(BENCH[0], heightAt(...BENCH), BENCH[1], 4.7));
    skin.setFloat('uSee', 0);
    bodySkin = skin;
    skin.setVector4('uRingF', uRingF);
    const [benchBox, sockBox] = await Promise.all([loadBox(scene, 'lm_bench'), loadBox(scene, 'lm_sock')]);
    const stand = (box, name, x, z, clip, reach) => {
      const one = instance(stage, box, name);
      one.holder.position.set(x, heightAt(x, z), z);
      for (const mesh of one.holder.getChildMeshes(false)) if (mesh.getTotalVertices() > 0) {
        mesh.material = skin;
        mesh.setBoundingInfo(new B.BoundingInfo(new B.Vector3(-reach, -20, -reach), new B.Vector3(reach, reach, reach)));
      }
      (one.groups[clip] ?? Object.values(one.groups)[0])?.start(true, 1);
      return one;
    };
    const bench = stand(benchBox, 'isle bench', ...BENCH, 'idle', 45);
    stand(sockBox, 'isle sock', 368, -52, 'sway', 130);
    lamp = bench.node('lamp_base'); head = bench.node('lamp_head') ?? lamp;
    if (lamp) rest = lamp.rotationQuaternion?.clone() ?? B.Quaternion.FromEulerVector(lamp.rotation);
    const shades = createShades(stage, 8), [bx, bz] = BENCH, by = heightAt(bx, bz) + .06;
    for (const [dx, dz] of [[-15.4, -4.3], [-15.4, 4.3], [15.4, -4.3], [15.4, 4.3]]) shades.take().put(bx + dx, by, bz + dz, 3.2, .55);
    shades.take().put(bx + 10.6, by, bz + 1, 8, .5);
    shades.take().put(bx - 3, by, bz, 13, .3);
    shades.flush();
  } catch (e) { console.warn('isle marks: the bench or the sock did not come', e); }

  // the lamp follows you, after the bench's own clip has had its say
  scene.onAfterAnimationsObservable.add(() => {
    const me = stage.now.player;
    if (!lamp || !me) return;
    const at = lamp.getAbsolutePosition();
    const want = Math.atan2(me.x - at.x, me.z - at.z) - Math.atan2(.55, .42); // where it points at rest
    turned += Math.atan2(Math.sin(want - turned), Math.cos(want - turned)) * .04;
    lamp.rotationQuaternion = rest.multiply(B.Quaternion.RotationAxis(B.Axis.Y, turned));
  });

  // ---------------------------------------------------------------- what changes, every frame
  let last = 0, clock = 0, primed = false, lastR = 0, ringT = 0, ringOn = 0, centre = [0, 540];
  let thing = { kind: 0, from: -99, dir: 1, long: 8 }, next = 3;
  const places = KNOWN.map(id => PLACES[id]);
  const watched = () => { // a show looks at the Door: a narrow lens, turned to it
    const e = stage.eye; if (!e) return false;
    const fov = e.fov > 3.5 ? e.fov : e.fov * 180 / Math.PI, a = [e.tx - e.x, e.tz - e.z], b = [-e.x, Z - e.z];
    return fov < 34 && (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b) || 1) > .96;
  };
  const lit = (i, x, y, z, r, red, green, blue, halo) => {
    const now = stage.now, out = now.dark > .02 && Math.hypot(x - now.ping[0], z - now.ping[1]) > now.ping[2];
    lamps.set(i, x, y, z, out ? 0 : r, red, green, blue, halo);
  };
  scene.onBeforeRenderObservable.add(() => {
    const t = performance.now(), dt = last ? Math.min(.1, (t - last) / 1000) : 1 / 60, now = stage.now;
    last = t; clock += dt;
    // where you have been: the edges close
    const land = globalThis.__game?.world?.land;
    if (land?.knownAt) {
      places.forEach(([x, z], i) => {
        const to = i >= 8 || land.knownAt(x, z) > .5 ? 1 : 0;
        seen[i] = primed ? seen[i] + Math.max(-dt * 1.4, Math.min(dt * 1.4, to - seen[i])) : to;
      });
      primed = true;
    }
    // the first ring: told by the land through uPing; it goes 8.7 (e^t - 1) m
    const [px, pz, pr] = now.ping;
    if (now.dark > 0 && lastR > 0 && pr > lastR + .5) { ringOn = 1; ringT = Math.log(pr / 8.7 + 1); centre = [px, pz]; }
    else if (ringOn) { ringT += dt; if (ringT > 9) ringOn = 0; }
    lastR = pr;
    uRingF.set(centre[0], centre[1], ringT, ringOn);
    // the Door's gap: 20 m when you come, 20 more for each part (art direction, 3)
    const to = door.force ?? 20 + 80 * Math.min(1, now.day ?? 0);
    door.lift += Math.max(-dt * door.rate, Math.min(dt * door.rate, to - door.lift));
    // what goes past in it: two or three a minute, and always one while a show looks
    if (clock - thing.from > thing.long && (clock > next || watched())) {
      thing = { kind: (thing.kind + 1 + Math.floor(rnd() * 3)) % 4, from: clock, dir: rnd() < .5 ? 1 : -1, long: 9 };
      next = clock + thing.long + 12 + rnd() * 16;
    }
    const u = (clock - thing.from) / thing.long, [tw, th] = SIZES[thing.kind];
    if (u < 1) uThing.set(thing.dir * (-105 + 210 * u), thing.kind, tw, th + (thing.kind === 1 ? 0 : Math.abs(Math.sin(u * 40)) * .7));
    else uThing.set(0, 0, 0, 0);
    // the lamp's beam, when you are near the bench
    const me = now.player;
    if (head && me) {
      const at = head.getAbsolutePosition(), near = Math.hypot(me.x - BENCH[0], me.z - BENCH[1]);
      uLamp.set(at.x, at.y, at.z, Math.max(0, Math.min(1, (90 - near) / 30)) * (now.dark > .5 ? 0 : 1));
    }
    // the bench turns to glass when it would hide you
    if (bodySkin && me && stage.eye) {
      see += Math.max(-dt * 5, Math.min(dt * 5, (benchHides(stage.eye, me) ? 1 : 0) - see));
      bodySkin.setFloat('uSee', see);
    }
    // sparks
    under.forEach((i, n) => {
      const slab = slabs[n % slabs.length], s = Math.floor(clock * 3 + n * 1.7), flick = ((s * 16807) % 97) / 97;
      lit(i, slab[0] + (n % 2 ? .5 : -.5) * slab[4] * .8, slab[1] + heightAt(0, -300) - 4 + flick * 5, -300 + (n % 3 - 1) * 16, flick > .55 ? .6 : 0, 1, 2.6, .35, 1);
    });
    { // it goes from the west half, gets half way over the gap, and falls
      const s = (clock % 3.6) / 3.6, y = bridge.y + 49;
      const at = k => { const q = Math.max(0, Math.min(1, k * 1.6)), f = Math.max(0, k - .625) / .375; return [bridge.x - 20 + q * 19 + f * 1.5, y - 4 * f * f * 6 + Math.sin(q * Math.PI) * 4, bridge.z]; };
      lit(crossing, ...at(s), s < .92 ? 1.1 * (1 - Math.max(0, s - .7) * 3) : 0, 1.3, 1.9, 2.6, 1);
      trail.forEach((i, n) => lit(i, ...at(Math.max(0, s - (n + 1) * .025)), s < .9 ? .55 - n * .07 : 0, .9, 1.4, 2.2, .7));
    }
    // and what the shaders hear
    glass.setFloats('uSeen', seen); glass.setVector4('uRingF', uRingF); glass.setFloat('uLift', door.lift);
    glow.setFloat('uLift', door.lift); glow.setVector4('uThing', uThing); glow.setVector4('uRingF', uRingF); glow.setVector4('uLamp', uLamp);
  });
  return { door };
}
